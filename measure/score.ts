// Compares readings with what is printed and sums up the result. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { addsUp, checkFigures, figuresOf } from '../src/read/checks.ts';
import type { Reading, Word } from '../src/read/types.ts';
import { largestAmount, strongestLabel } from './baselines.ts';
import type { Truth } from './cord.ts';
import { share, type Share } from './stats.ts';

interface Found {
  total: number | null;
  subtotal: number | null;
  tax: number | null;
  prices: number[];
  addsUp: boolean;
}

/** One receipt: the printed values, and what each method found. */
export interface Row {
  id: number;
  truth: Truth;
  /** The real reader on the photo. */
  photo: Found & { looks: 1 | 2; seconds: number };
  /** The same rules on the word boxes that people typed in, so without OCR mistakes. */
  typed: Found;
  /** Totals found without arithmetic, from the first look at the photo. */
  label: number | null;
  largest: number | null;
}

export interface Summary {
  receipts: number;
  withTotal: number;
  photo: Report;
  typed: Report;
  label: Share;
  largest: Share;
  /** Receipts read a second time because the first look did not add up. */
  secondLooks: number;
  medianSeconds: number;
}

export interface Report {
  total: Share;
  noTotal: number;
  subtotal: Share;
  tax: Share;
  /** Printed item prices that were found, and found prices that are really printed. */
  pricesFound: Share;
  pricesRight: Share;
  addsUp: Share;
  /** The number that decides whether the check can be trusted: marked as adding up, but the total is wrong. */
  addsUpButWrong: Share;
  addsUpAndRight: Share;
  doubtfulButRight: Share;
}

export const same = (a: number | null, b: number | null) => a !== null && b !== null && Math.abs(a - b) < 0.005;

export function found(reading: Reading): Found {
  const figures = figuresOf(reading);
  // CORD labels discounts between the items apart from item prices, so negative lines are left out.
  const prices = figures.items.filter((value) => value >= 0);
  const { total, subtotal, tax } = figures;
  return { total, subtotal, tax, prices, addsUp: addsUp(checkFigures(figures)) };
}

export const baselines = (words: Word[]) => ({ label: strongestLabel(words), largest: largestAmount(words) });

/** How many prices appear in both lists, counting repeated prices as often as they appear. */
export function matches(printed: number[], read: number[]): number {
  const left = [...read];
  return printed.filter((price) => {
    const at = left.findIndex((value) => same(value, price));
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  }).length;
}

function report(rows: Row[], pick: (row: Row) => Found): Report {
  const add = (count: (row: Row) => number) => rows.reduce((all, row) => all + count(row), 0);
  const right = (row: Row) => same(pick(row).total, row.truth.total);
  const known = rows.filter((row) => row.truth.total !== null);
  const field = (name: 'subtotal' | 'tax') => {
    const labelled = rows.filter((row) => row.truth[name] !== null);
    return share(labelled.filter((row) => same(pick(row)[name], row.truth[name])).length, labelled.length);
  };
  const [trusted, doubtful] = [known.filter((r) => pick(r).addsUp), known.filter((r) => !pick(r).addsUp)];
  const inBoth = add((row) => matches(row.truth.prices, pick(row).prices));
  return {
    total: share(known.filter(right).length, known.length),
    noTotal: known.filter((row) => pick(row).total === null).length,
    subtotal: field('subtotal'),
    tax: field('tax'),
    pricesFound: share(
      inBoth,
      add((row) => row.truth.prices.length),
    ),
    pricesRight: share(
      inBoth,
      add((row) => pick(row).prices.length),
    ),
    addsUp: share(trusted.length, known.length),
    addsUpButWrong: share(trusted.filter((r) => !right(r)).length, trusted.length),
    addsUpAndRight: share(trusted.filter(right).length, trusted.length),
    doubtfulButRight: share(doubtful.filter(right).length, doubtful.length),
  };
}

export function summarise(rows: Row[]): Summary {
  const known = rows.filter((row) => row.truth.total !== null);
  const correct = (name: 'label' | 'largest') =>
    share(known.filter((row) => same(row[name], row.truth.total)).length, known.length);
  const seconds = rows.map((row) => row.photo.seconds).sort((a, b) => a - b);
  return {
    receipts: rows.length,
    withTotal: known.length,
    photo: report(rows, (row) => row.photo),
    typed: report(rows, (row) => row.typed),
    label: correct('label'),
    largest: correct('largest'),
    secondLooks: rows.filter((row) => row.photo.looks === 2).length,
    medianSeconds: seconds[seconds.length >> 1] ?? 0,
  };
}
