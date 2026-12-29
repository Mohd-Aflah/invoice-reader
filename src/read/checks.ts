// The arithmetic that decides whether a reading can be trusted. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import type { MoneyField, Reading } from './types.ts';

export type Result = 'pass' | 'fail' | 'unknown';
export type CheckId = 'items' | 'total' | 'paid' | 'date' | 'currency' | 'copy';

export interface Check {
  id: CheckId;
  result: Result;
  /** What was compared, in plain words, with the numbers used. */
  says: string;
  /** Something only a person can settle, so the document should not be approved unseen. */
  ask?: true;
}

export type Figures = Record<MoneyField, number | null> & { items: number[] };

export function figuresOf(reading: Reading): Figures {
  const value = (field: MoneyField) => reading[field]?.value ?? null;
  return {
    subtotal: value('subtotal'),
    discount: value('discount'),
    service: value('service'),
    tax: value('tax'),
    rounding: value('rounding'),
    total: value('total'),
    paid: value('paid'),
    change: value('change'),
    items: reading.items.map((item) => item.amount.value),
  };
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Large whole amounts, such as rupiah, may be a unit out from rounding. Amounts with cents may be a cent out. */
const slack = (total: number) => (Number.isInteger(total) && Math.abs(total) >= 1000 ? 1.001 : 0.011);
const same = (a: number, b: number) => Math.abs(a - b) <= slack(b);

/** Whole amounts without cents, all others with two, for example 1,250 and 62.50. */
export function showAmount(value: number): string {
  const digits = Number.isInteger(value) ? 0 : 2;
  return value.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: 2 });
}

function checkItems({ items, subtotal }: Figures): Check {
  const id = 'items';
  if (!items.length) return { id, result: 'unknown', says: 'No items were read.' };
  if (subtotal === null) return { id, result: 'unknown', says: 'No subtotal is printed to compare with.' };
  const all = sum(items);
  const priced = sum(items.filter((v) => v > 0));
  if (same(all, subtotal) || same(priced, subtotal))
    return { id, result: 'pass', says: `The items add up to the subtotal, ${showAmount(subtotal)}.` };
  return {
    id,
    result: 'fail',
    says: `The items add up to ${showAmount(all)}, but the subtotal is ${showAmount(subtotal)}.`,
  };
}

function checkTotal(f: Figures): Check {
  const id = 'total';
  if (f.total === null) return { id, result: 'unknown', says: 'No total was found.' };
  if (f.subtotal === null && !f.items.length)
    return { id, result: 'unknown', says: 'There is no subtotal and no item to build the total from.' };
  const start = f.subtotal ?? sum(f.items);
  const from = f.subtotal === null ? 'items' : 'subtotal';
  const [tax, discount] = [f.tax ?? 0, Math.abs(f.discount ?? 0)];
  const base = start + (f.service ?? 0) + (f.rounding ?? 0);
  if (same(base + tax - discount, f.total))
    return {
      id,
      result: 'pass',
      says: `The ${from} plus tax and service minus discount is the total, ${showAmount(f.total)}.`,
    };
  // Fits only when a printed tax or discount is left out. That may be how the shop prints it, or a wrong total.
  if (same(base - discount, f.total) || same(base + tax, f.total))
    return { id, result: 'unknown', says: `The ${from} is the total only if a printed tax or discount is left out.` };
  const made = showAmount(base + tax - discount);
  const says = `The ${from}, tax, service and discount give ${made}, not ${showAmount(f.total)}.`;
  return { id, result: 'fail', says };
}

function checkPaid({ paid, change, total }: Figures): Check {
  const id = 'paid';
  if (paid === null || total === null)
    return { id, result: 'unknown', says: 'The amount paid is not printed or was not found.' };
  const kept = paid - Math.abs(change ?? 0);
  if (same(kept, total)) return { id, result: 'pass', says: `Paid minus change is the total, ${showAmount(total)}.` };
  return {
    id,
    result: 'fail',
    says: `Paid minus change is ${showAmount(kept)}, but the total is ${showAmount(total)}.`,
  };
}

export const checkFigures = (figures: Figures): Check[] => [
  checkItems(figures),
  checkTotal(figures),
  checkPaid(figures),
];

function checkDate(date: Reading['date'], today: string): Check {
  const id = 'date';
  if (!date) return { id, result: 'unknown', says: 'No date was found.' };
  if (date.iso > today) return { id, result: 'fail', says: `${date.iso} is in the future.` };
  if (Number(today.slice(0, 4)) - Number(date.iso.slice(0, 4)) > 20)
    return { id, result: 'fail', says: `${date.iso} is more than 20 years ago.` };
  if (date.unsure)
    return { id, result: 'unknown', says: `Day and month could be swapped. Read as ${date.iso}.`, ask: true };
  return { id, result: 'pass', says: `${date.iso} is a possible date.` };
}

function checkCurrency({ code, unsure }: Reading['currency']): Check {
  const id = 'currency';
  if (!code) return { id, result: 'unknown', says: 'The document does not show its currency.' };
  if (unsure) return { id, result: 'unknown', says: 'A $ alone could be US, Singapore or other dollars.', ask: true };
  return { id, result: 'pass', says: `The amounts are in ${code}.` };
}

const plain = (shop: Reading['shop']) => shop?.text.toLowerCase().replace(/[^a-z0-9]/g, '') ?? '';

function checkCopy(reading: Reading, others: Reading[]): Check {
  const id = 'copy';
  const { total, date, currency, shop } = reading;
  if (!total || !date) return { id, result: 'unknown', says: 'A date and a total are needed to look for copies.' };
  const alike = others.filter(
    (o) => o.total?.value === total.value && o.date?.iso === date.iso && o.currency.code === currency.code,
  );
  if (!alike.length) return { id, result: 'pass', says: 'No other document here has the same date and total.' };
  // Two photos of one receipt rarely give the same shop text, so a different name does not rule out a copy.
  if (plain(shop) && alike.some((o) => plain(o.shop) === plain(shop)))
    return { id, result: 'fail', says: 'Another document here has the same shop, date and total.' };
  const says = 'Another document has the same date and total. Check whether it is a copy.';
  return { id, result: 'unknown', says, ask: true };
}

export function runChecks(reading: Reading, others: Reading[], today: string): Check[] {
  const { date, currency } = reading;
  const about = [checkDate(date, today), checkCurrency(currency), checkCopy(reading, others)];
  return [...checkFigures(figuresOf(reading)), ...about];
}

/** The rule being measured: the total is confirmed by at least one sum, and no sum contradicts it. */
export function addsUp(checks: Check[]): boolean {
  const sums = checks.filter((c) => c.id === 'items' || c.id === 'total' || c.id === 'paid');
  return sums.some((c) => c.id !== 'items' && c.result === 'pass') && sums.every((c) => c.result !== 'fail');
}

/** Whether a document may be approved without a person looking at it first. */
export const canSkipReview = (checks: Check[]) =>
  addsUp(checks) && checks.every((check) => check.result !== 'fail' && !check.ask);
