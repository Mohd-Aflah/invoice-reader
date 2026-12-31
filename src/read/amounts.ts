// Turns printed text into numbers and dates. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

const CURRENCY = /^(?:rp|idr|usd|eur|gbp|inr|sgd|myr|rm|rs|[$€£₹])\.?/i;
const LOOKALIKES: Record<string, string> = { O: '0', o: '0', D: '0', l: '1', I: '1', '|': '1', S: '5', B: '8' };

/** OCR often swaps a digit for a letter of the same shape. Only repaired when most of the word is digits already. */
function repairDigits(text: string): string {
  const digits = text.replace(/\D/g, '').length;
  const letters = text.replace(/[^a-z|]/gi, '').length;
  if (!letters || digits < 2 || letters > digits / 2) return text;
  return text.replace(/[OoDlI|SB]/g, (letter) => LOOKALIKES[letter]);
}

/** Three digits after a mark means thousands, one or two means a decimal part. Anything else is not trusted. */
function plainNumber(text: string): number | null {
  const [, whole, cents = ''] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(text)!;
  if (!/^\d+$/.test(whole) && !/^\d{1,4}(?:[.,]\d{3})+$/.test(whole)) return null;
  const digits = whole.replace(/[.,]/g, '');
  return digits.length > 11 ? null : Number(`${digits}.${cents || 0}`);
}

/** Reads 1,234.56 and 1.234,56 and 12.000 (twelve thousand). Returns null for anything that is not a clear amount. */
export function parseAmount(text: string): number | null {
  let rest = text.trim().replace(/^[@*:=~]+|[*:=~]+$/g, '');
  const negative = /^\(.*\)$/.test(rest) || /^-|^(?:rp|[$€£₹])\.?\s*-|\d-$/i.test(rest);
  rest = rest
    .replace(/[()\s]/g, '')
    .replace(/^-/, '')
    .replace(CURRENCY, '')
    .replace(/^-/, '');
  rest = repairDigits(rest.replace(/[.,]?-$/, '').replace(/[.,]$/, ''));
  const value = plainNumber(rest);
  return value === null ? null : negative && value ? -value : value;
}

/** Whether the text is written the way prices are, not just a bare count or code. */
export const looksLikeMoney = (text: string) =>
  parseAmount(text) !== null && (/\d[.,]\d/.test(text) || CURRENCY.test(text.replace(/^[-(@]+/, '')));

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const INDONESIAN: Record<string, string> = { mei: 'may', agu: 'aug', okt: 'oct', des: 'dec' };

function monthNumber(name: string): number {
  const short = name.slice(0, 3).toLowerCase();
  return MONTHS.indexOf(INDONESIAN[short] ?? short) + 1;
}

/** Returns YYYY-MM-DD, or null when no such day exists. */
export function isoDate(year: number, month: number, day: number): string | null {
  const full = year < 100 ? 2000 + year : year;
  const date = new Date(Date.UTC(full, month - 1, day));
  const real = date.getUTCMonth() === month - 1 && date.getUTCDate() === day && full >= 1900 && full < 2100;
  return real ? date.toISOString().slice(0, 10) : null;
}

/** Finds the first real date in a line. Slashed dates are read day first unless only month first is possible. */
export function findDate(text: string): { iso: string; unsure: boolean } | null {
  const sure = (iso: string | null) => (iso ? { iso, unsure: false } : null);
  let found = /(?<!\d)(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(text);
  if (found) return sure(isoDate(+found[1], +found[2], +found[3]));
  // "2 Martabak 25.000" is an item and its price, not 2 March 2025: a year does not run on into an amount.
  found = /(?<!\d)(\d{1,2})[\s\-/.]*([a-z]{3,9})[\s\-/.,']*(\d{4}|\d{2})(?!\d|[.,]\d+(?![\d:]))/i.exec(text);
  if (found && monthNumber(found[2])) return sure(isoDate(+found[3], monthNumber(found[2]), +found[1]));
  found = /([a-z]{3,9})\.?\s*(\d{1,2}),?\s+(\d{4})(?!\d)/i.exec(text);
  if (found && monthNumber(found[1])) return sure(isoDate(+found[3], monthNumber(found[1]), +found[2]));
  found = /(?<![\d.,])(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?![\d.,]\d|\d)/.exec(text);
  if (!found) return null;
  const [first, second, year] = [+found[1], +found[3], +found[4]];
  const dayFirst = isoDate(year, second, first);
  if (!dayFirst) return sure(isoDate(year, first, second));
  return { iso: dayFirst, unsure: first <= 12 && second <= 12 && first !== second };
}
