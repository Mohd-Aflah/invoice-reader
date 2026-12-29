// Finds the sheet of paper in a photo, so that tables and hands are not read as text.
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.

/** Average brightness of the picture in a coarse grid of square cells. */
export interface Grid {
  columns: number;
  rows: number;
  data: Float64Array;
}

/** The brightness that best separates two groups of cells (Otsu's method). */
export function splitLevel(values: ArrayLike<number>): number {
  const counts = new Array<number>(256).fill(0);
  for (let i = 0; i < values.length; i++) counts[Math.min(255, Math.max(0, Math.round(values[i])))]++;
  const whole = counts.reduce((all, n, level) => all + n * level, 0);
  let [below, belowSum, best, level] = [0, 0, -1, 0];
  for (let i = 0; i < 255; i++) {
    below += counts[i];
    belowSum += i * counts[i];
    const above = values.length - below;
    if (!below || !above) continue;
    const apart = below * above * (belowSum / below - (whole - belowSum) / above) ** 2;
    if (apart > best) [best, level] = [apart, i];
  }
  return level;
}

/** The cells that hang together with `start` and are brighter than `level`. Marks them as seen. */
function brightArea({ columns, data }: Grid, start: number, level: number, seen: Uint8Array): number[] {
  const area = [start];
  seen[start] = 1;
  for (const cell of area) {
    const x = cell % columns;
    for (const next of [cell - columns, cell + columns, x ? cell - 1 : -1, x < columns - 1 ? cell + 1 : -1]) {
      if (next < 0 || next >= data.length || seen[next] || data[next] <= level) continue;
      seen[next] = 1;
      area.push(next);
    }
  }
  return area;
}

type Point = [x: number, y: number];

/** Half of the outline around the points: the corners passed when always turning the same way. */
function outlineHalf(points: Point[]): Point[] {
  const corners: Point[] = [];
  for (const [x, y] of points) {
    while (corners.length > 1) {
      const [[ax, ay], [bx, by]] = corners.slice(-2);
      if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) > 0) break;
      corners.pop();
    }
    corners.push([x, y]);
  }
  return corners.slice(0, -1);
}

function insideOutline(corners: Point[], x: number, y: number): boolean {
  return corners.every(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
  });
}

/**
 * Returns 1 for each cell on the paper, or null when no sheet stands out. The sheet is the largest bright area with
 * straight edges drawn around it, so a corner in shadow still counts as paper.
 */
export function findPaper(grid: Grid): Uint8Array | null {
  const level = splitLevel(grid.data);
  const seen = new Uint8Array(grid.data.length);
  let largest: number[] = [];
  for (let cell = 0; cell < seen.length; cell++) {
    if (seen[cell] || grid.data[cell] <= level) continue;
    const area = brightArea(grid, cell, level, seen);
    if (area.length > largest.length) largest = area;
  }
  const share = largest.length / seen.length;
  if (share < 0.12 || share > 0.92) return null;
  const place = (cell: number): Point => [cell % grid.columns, Math.floor(cell / grid.columns)];
  const points = largest.map(place).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const corners = [...outlineHalf(points), ...outlineHalf([...points].reverse())];
  return seen.map((_, cell) => (insideOutline(corners, ...place(cell)) ? 1 : 0));
}
