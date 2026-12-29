// Exports approved documents for a spreadsheet. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import type { Reading } from './types.ts';

const COLUMNS = 'File,Shop,Date,Currency,Line,Quantity,Amount,Subtotal,Discount,Service,Tax,Rounding,Total';

/** A spreadsheet runs text that starts like a formula. A quote mark in front keeps it as text. */
function cell(value: string | number | null): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  const text = /^[\s\p{Cf}]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value) ? `'${value}` : value;
  return /[",;\n\r\t]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** One row for the document itself, then one for each item. Only the document row has totals, so columns can be summed. */
function rowsFor({ file, reading: r }: { file: string; reading: Reading }): (string | number | null)[][] {
  const about = [file, r.shop?.text ?? '', r.date?.iso ?? '', r.currency.code];
  const sums = [r.subtotal, r.discount, r.service, r.tax, r.rounding, r.total].map((m) => m?.value ?? null);
  const items = r.items.map((i) => [...about, i.name, i.quantity, i.amount.value, ...sums.map(() => null)]);
  return [[...about, 'Document total', null, null, ...sums], ...items];
}

/** Starts with a byte order mark, which Excel needs to read accents correctly. */
export function toCsv(documents: { file: string; reading: Reading }[]): string {
  const lines = documents.flatMap(rowsFor).map((row) => row.map(cell).join(','));
  return `\uFEFF${[COLUMNS, ...lines].join('\r\n')}\r\n`;
}
