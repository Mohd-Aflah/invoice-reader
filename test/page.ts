import type { Word } from '../src/read/types.ts';

/** Lays rows of words out as a receipt: the last word of a row ends at the right edge, the rest start at the left. */
export function page(rows: string[][]): Word[] {
  return rows.flatMap((row, line) => {
    let x = 20;
    return row.map((text, i): Word => {
      const width = text.length * 10;
      const x0 =
        row.length > 1 && i === row.length - 1 && /\d{3}$|\d\.\d\d$/.test(text) && row.length < 4 ? 400 - width : x;
      x = x0 + width + 8;
      return { text, confidence: 95, x0, x1: x0 + width, y0: 40 + line * 30, y1: 60 + line * 30 };
    });
  });
}
