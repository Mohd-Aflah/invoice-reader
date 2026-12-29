// Ranges for measured shares. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

export interface Share {
  count: number;
  of: number;
  /** Where the true share probably lies (95%), by the Wilson method, which also suits small counts and zero. */
  range: [number, number];
}

export function share(count: number, of: number): Share {
  if (!of) return { count, of, range: [0, 1] };
  const z = 1.96;
  const p = count / of;
  const scale = 1 + (z * z) / of;
  const middle = p + (z * z) / (2 * of);
  const spread = z * Math.sqrt((p * (1 - p)) / of + (z * z) / (4 * of * of));
  return { count, of, range: [Math.max(0, (middle - spread) / scale), Math.min(1, (middle + spread) / scale)] };
}
