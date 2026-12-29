// Shapes shared by the reader, the page and the measurement. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

/** Pixels on the picture that was read, measured from its top left corner. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Word extends Box {
  text: string;
  /** How sure OCR is, from 0 to 100. */
  confidence: number;
}

/** A number and where it is printed. The box is missing when a person typed the number. */
export interface Money {
  value: number;
  box?: Box;
}

/** One line of a receipt. A discount printed between the items has a negative amount. */
export interface Item {
  name: string;
  quantity: number | null;
  amount: Money;
}

export const MONEY_FIELDS = ['subtotal', 'discount', 'service', 'tax', 'rounding', 'total', 'paid', 'change'] as const;
export type MoneyField = (typeof MONEY_FIELDS)[number];

/** Everything read from one document. A field that was not found is null, never a guess. */
export interface Reading extends Record<MoneyField, Money | null> {
  shop: { text: string; box?: Box } | null;
  /** `iso` is YYYY-MM-DD. `unsure` means day and month could be the other way round. */
  date: { iso: string; unsure: boolean; box?: Box } | null;
  /** Three-letter code, or an empty string when the document does not show it. A bare $ is `unsure`. */
  currency: { code: string; unsure: boolean };
  items: Item[];
}

export function around(boxes: Box[]): Box {
  return {
    x0: Math.min(...boxes.map((b) => b.x0)),
    y0: Math.min(...boxes.map((b) => b.y0)),
    x1: Math.max(...boxes.map((b) => b.x1)),
    y1: Math.max(...boxes.map((b) => b.y1)),
  };
}
