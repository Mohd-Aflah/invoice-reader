// Reads the CORD v2 receipts and what is really printed on them. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import type { Word } from '../src/read/types.ts';

export interface Truth {
  total: number | null;
  subtotal: number | null;
  tax: number | null;
  /** Item prices, in the order they are printed. */
  prices: number[];
}

interface Point {
  [corner: string]: number;
}
export interface Label {
  gt_parse: Record<string, unknown>;
  valid_line: { category: string; words: { text: string; quad: Point }[] }[];
}

/**
 * A separate, simpler number reader than the one being measured. It can assume that the text is one correct amount
 * from an Indonesian receipt: a mark before one or two last digits is a decimal mark, any other is for thousands.
 */
export function truthNumber(value: unknown): number | null {
  const text = Array.isArray(value) ? value[0] : value;
  if (typeof text !== 'string') return null;
  const digits = /\d[\d.,\s]*/
    .exec(text)?.[0]
    .replace(/\s/g, '')
    .replace(/[.,]+$/, '');
  if (!digits) return null;
  const [, whole, cents = '0'] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(digits)!;
  return Number(`${whole.replace(/[.,]/g, '')}.${cents}`);
}

const part = (value: unknown) => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {});

export function truthOf(label: Label): Truth {
  const { menu, sub_total: sums, total } = label.gt_parse;
  const field = (group: unknown, name: string) => truthNumber(part(group)[name]);
  return {
    total: field(total, 'total_price'),
    subtotal: field(sums, 'subtotal_price'),
    tax: field(sums, 'tax_price'),
    prices: [menu].flat().flatMap((item) => field(item, 'price') ?? []),
  };
}

/** The word boxes people drew for the dataset. Only lines with a meaning are in there, so they are easier than OCR. */
export function labelledWords(label: Label): Word[] {
  return label.valid_line.flatMap((line) =>
    line.words.map(({ text, quad: q }) => ({
      text,
      confidence: 100,
      x0: Math.min(q.x1, q.x4),
      y0: Math.min(q.y1, q.y2),
      x1: Math.max(q.x2, q.x3),
      y1: Math.max(q.y3, q.y4),
    })),
  );
}
