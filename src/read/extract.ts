// Finds the shop, date, items and totals in a page of words. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { findDate } from './amounts.ts';
import { checkFigures, type Figures } from './checks.ts';
import { currencyOf, roleOf, totalStrength, type Role } from './labels.ts';
import { groupLines, splitLine, type Amount, type Line } from './lines.ts';
import { around, type Box, type Item, type Money, type Reading, type Word } from './types.ts';

interface Row extends Line {
  text: string;
  amounts: Amount[];
  role: Role | null;
}

/** A value for the total, with how strongly its label says so. */
interface Claim {
  money: Money;
  strength: number;
  row: Row | null;
}

const last = (row: Row) => row.amounts.at(-1);
const toMoney = (amount: Amount): Money => ({ value: amount.value, box: amount.box });
const printed = (row: Row) => row.words.map((w) => w.text).join(' ');
const wordy = (text: string) => /[a-z]{2}/i.test(text);

export function toRows(words: Word[]): Row[] {
  const rows = groupLines(words).map((line): Row => {
    const { amounts, text, lastLabel } = splitLine(line);
    // "Items: 3  Subtotal 24,500" holds two pairs. The words just before the last amount decide.
    return { ...line, amounts, text, role: roleOf(lastLabel) ?? roleOf(text) };
  });
  // A label whose amount slipped onto the next line takes the amount from there.
  rows.forEach((row, i) => {
    const next = rows[i + 1];
    if (!row.role || row.amounts.length || !next?.amounts.length || wordy(next.text)) return;
    row.amounts = next.amounts;
    next.amounts = [];
  });
  return rows;
}

/** Where the items end: the first summary line after something with a price. */
function summaryStart(rows: Row[]): number {
  const ends: (Role | null)[] = ['subtotal', 'total', 'tax', 'service', 'cash', 'card'];
  const priced = rows.findIndex((row) => last(row)?.money);
  const start = rows.findIndex((row, i) => i >= priced && ends.includes(row.role) && row.amounts.length);
  return start < 0 ? rows.length : start;
}

/** Prices stand in one column, so an amount that ends far from that column is part of an address, code or name. */
function inPriceColumn(amount: Amount, summary: Row[], width: number): boolean {
  const edges = summary.flatMap((row) => (row.role && last(row) ? [last(row)!.box.x1] : []));
  return !edges.length || edges.some((edge) => Math.abs(edge - amount.box.x1) < width * 0.12);
}

function quantityOf(row: Row): number | null {
  const marked = /(?:^|\s)(\d{1,3})\s?x\b|\bx\s?(\d{1,3})(?:\s|$)/i.exec(printed(row));
  if (marked) return Number(marked[1] ?? marked[2]);
  const count = row.amounts.slice(0, -1).find((a) => !a.money && Number.isInteger(a.value) && a.value < 1000);
  return count?.value ?? null;
}

function readItems(rows: Row[], summary: Row[], width: number): Item[] {
  const plainPrices = summary.some((row) => row.role && last(row) && !last(row)!.money);
  const items: Item[] = [];
  let heading = '';
  for (const row of rows) {
    const price = last(row);
    const isPrice = price && (price.money || (plainPrices && Math.abs(price.value) >= 100));
    if (!isPrice || !inPriceColumn(price, summary, width)) {
      if (wordy(row.text)) heading = row.text;
      continue;
    }
    const amount = toMoney(price);
    if (row.role === 'discount') amount.value = -Math.abs(amount.value);
    items.push({ name: wordy(row.text) ? row.text : heading, quantity: quantityOf(row), amount });
    heading = '';
  }
  return items;
}

/** A bare small number beside a label is a count or a rate when the other amounts are written as prices. */
function isAmount(amount: Amount | undefined, rows: Row[]): amount is Amount {
  if (!amount) return false;
  return amount.money || amount.value === 0 || amount.value >= 100 || !rows.some((row) => last(row)?.money);
}

const claimsFor = (rows: Row[], role: Role | null): Claim[] =>
  rows.flatMap((row) => {
    const amount = last(row);
    if (row.role !== role || !isAmount(amount, rows)) return [];
    return [{ money: toMoney(amount), strength: totalStrength(row.text), row }];
  });

/** One tax line, or all of them added up, for example state and central GST. */
function withSum(claims: Claim[]): (Money | null)[] {
  if (!claims.length) return [null];
  const single = claims.map((c) => c.money);
  if (claims.length === 1) return single;
  const boxes = single.map((m) => m.box).filter((b): b is Box => !!b);
  return [{ value: single.reduce((a, m) => a + m.value, 0), box: around(boxes) }, ...single];
}

export function totalClaims(rows: Row[]): Claim[] {
  const named = claimsFor(rows, 'total');
  // Some receipts only print a subtotal, only what was paid, or a total whose label could not be read.
  const fallback = (['subtotal', 'card', 'cash'] as const).flatMap((role) => claimsFor(rows, role).slice(-1));
  const unnamed = claimsFor(rows, null).filter((claim) => last(claim.row!)!.money);
  return [
    ...named,
    ...fallback.map((claim) => ({ ...claim, strength: named.length ? 0 : 0.5 })),
    ...unnamed.map((claim) => ({ ...claim, strength: 0 })),
  ];
}

interface Choice {
  subtotal: Money | null;
  discount: Money | null;
  service: Money | null;
  tax: Money | null;
  rounding: Money | null;
  total: Money | null;
  paid: Money | null;
  change: Money | null;
}

/** Points for a set of figures: what the labels say, plus what the arithmetic confirms. */
function score(choice: Choice, strength: number, items: Item[]): number {
  const figures = Object.fromEntries(Object.entries(choice).map(([k, m]) => [k, m?.value ?? null]));
  const checks = checkFigures({ ...figures, items: items.map((i) => i.amount.value) } as Figures);
  const points = { pass: 2, fail: -1, unknown: 0 };
  return strength + checks.reduce((all, check) => all + points[check.result], 0);
}

/** Tries each printed total with each printed subtotal, tax and payment, and keeps the set that agrees best. */
function choose(rows: Row[], items: Item[]): Choice {
  const one = (role: Role) => claimsFor(rows, role).at(-1)?.money ?? null;
  const [discount, service, rounding, change] = [one('discount'), one('service'), one('rounding'), one('change')];
  const taxes = withSum(claimsFor(rows, 'tax'));
  const payments = [...claimsFor(rows, 'cash'), ...claimsFor(rows, 'card')];
  const totals = totalClaims(rows);
  const bases = [...claimsFor(rows, 'subtotal'), ...claimsFor(rows, 'total')];
  let best: Choice = { subtotal: null, discount, service, tax: taxes[0], rounding, total: null, paid: null, change };
  let points = -Infinity;
  for (const total of totals.length ? totals : [{ money: null, strength: 0, row: null }]) {
    for (const base of [...bases.filter((b) => b.row !== total.row), null]) {
      for (const tax of taxes) {
        for (const paid of withSum(payments.filter((p) => p.row !== total.row))) {
          const choice = {
            subtotal: base?.money ?? null,
            discount,
            service,
            tax,
            rounding,
            total: total.money,
            paid,
            change,
          };
          const labelled = base?.row?.role === 'subtotal' ? 0.5 : 0;
          const result = score(choice, total.strength + labelled, items);
          if (result > points) [best, points] = [choice, result];
        }
      }
    }
  }
  return best;
}

/** The shop is usually the first line of real words at the top. */
function readShop(rows: Row[]): Reading['shop'] {
  const row = rows.slice(0, 6).find((r) => !r.role && /[a-z]{3}/i.test(r.text) && !last(r)?.money);
  return row ? { text: printed(row), box: row.box } : null;
}

function readDate(rows: Row[]): Reading['date'] {
  for (const row of rows) {
    const date = findDate(printed(row));
    if (date) return { ...date, box: row.box };
  }
  return null;
}

export function extract(words: Word[]): Reading {
  const rows = toRows(words);
  const start = summaryStart(rows);
  const width = Math.max(1, ...words.map((w) => w.x1)) - Math.min(...words.map((w) => w.x0), 0);
  const items = readItems(rows.slice(0, start), rows.slice(start), width);
  return {
    shop: readShop(rows.slice(0, start)),
    date: readDate(rows),
    currency: currencyOf(rows.map(printed).join('\n')),
    items,
    ...choose(rows.slice(start), items),
  };
}
