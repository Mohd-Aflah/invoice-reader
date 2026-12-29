import { expect, test } from 'vitest';
import { findDate, isoDate, looksLikeMoney, parseAmount } from '../src/read/amounts.ts';
import { extract } from '../src/read/extract.ts';
import { almostSame, currencyOf, roleOf } from '../src/read/labels.ts';
import { groupLines, splitLine, tiltOf } from '../src/read/lines.ts';
import type { Word } from '../src/read/types.ts';
import { page } from './page.ts';

test.each([
  ['1,234.56', 1234.56],
  ['1.234,56', 1234.56],
  ['12.000', 12000],
  ['1,346,000', 1346000],
  ['Rp 43.636', 43636],
  ['Rp5.000,-', 5000],
  ['$1,250.00', 1250],
  ['9.500,00', 9500],
  ['(300)', -300],
  ['-16,000', -16000],
  ['0', 0],
  ['2O,OOO', null],
  ['20,0O0', 20000],
])('the amount %s is read as %s', (text, value) => expect(parseAmount(text)).toBe(value));

test.each(['', 'TOTAL', '99,9999', '12:30', '10%', '12/03/2024', '1,2,3', '123456789012'])(
  '"%s" is not taken as an amount',
  (text) => expect(parseAmount(text)).toBeNull(),
);

test('a price is told apart from a bare count', () => {
  expect(looksLikeMoney('12.000')).toBe(true);
  expect(looksLikeMoney('Rp 500')).toBe(true);
  expect(looksLikeMoney('3')).toBe(false);
});

test('dates are read, and only marked unsure when day and month could be swapped', () => {
  expect(findDate('Date: 2024-03-15')).toEqual({ iso: '2024-03-15', unsure: false });
  expect(findDate('15/03/24 12:10')).toEqual({ iso: '2024-03-15', unsure: false });
  expect(findDate('03/15/2024')).toEqual({ iso: '2024-03-15', unsure: false });
  expect(findDate('04/03/2024')).toEqual({ iso: '2024-03-04', unsure: true });
  expect(findDate('7 Agustus 2023')).toEqual({ iso: '2023-08-07', unsure: false });
  expect(findDate('Invoice date March 5, 2024')).toEqual({ iso: '2024-03-05', unsure: false });
  expect(findDate('45/13/2024')).toBeNull();
  expect(isoDate(2023, 2, 29)).toBeNull();
});

test('lines are followed across a tilted page', () => {
  const tilted = (text: string, x: number, line: number): Word => {
    const y = 100 + line * 30 + x * 0.1;
    return { text, confidence: 95, x0: x, x1: x + 60, y0: y, y1: y + 20 };
  };
  const words = [0, 1, 2, 3].flatMap((n) => [tilted(`name${n}`, 10, n), tilted(`${n}.000`, 500, n)]);
  expect(tiltOf(words)).toBeCloseTo(0.1, 1);
  const lines = groupLines(words).map((line) => line.words.map((w) => w.text).join(' '));
  expect(lines).toEqual(['name0 0.000', 'name1 1.000', 'name2 2.000', 'name3 3.000']);
  expect(groupLines([])).toEqual([]);
});

test('a number cut in two is joined, but a count and a price are not', () => {
  const [line] = groupLines(page([['2', 'Tea', 'Rp', '43.', '636']]));
  expect(splitLine(line).amounts.map((a) => a.value)).toEqual([2, 43636]);
});

test.each([
  ['Sub-Total', 'subtotal'],
  ['GRAND TOTAL', 'total'],
  ['T0TAL', 'total'],
  ['SUBT0TAL', 'subtotal'],
  ['PB1 10%', 'tax'],
  ['Service Charge', 'service'],
  ['Total Item', 'count'],
  ['Cash Change', 'change'],
  ['TUNAI', 'cash'],
  ['Amount due', 'total'],
  ['Nasi Goreng', null],
])('the label %s means %s', (text, role) => expect(roleOf(text)).toBe(role));

test('one wrong letter is forgiven in long words only', () => {
  expect(almostSame('subtqtal', 'subtotal')).toBe(true);
  expect(almostSame('chang', 'change')).toBe(true);
  expect(almostSame('tex', 'tax')).toBe(false);
});

test('a currency is only settled by a mark that belongs to one country', () => {
  expect(currencyOf('Total Rp 12.000')).toEqual({ code: 'IDR', unsure: false });
  expect(currencyOf('TUNAI 50.00\nKEMBALI 5.00')).toEqual({ code: '', unsure: false });
  expect(currencyOf('Total $12.00')).toEqual({ code: 'USD', unsure: true });
  expect(currencyOf('Total S$12.00')).toEqual({ code: 'SGD', unsure: false });
});

const receipt = [
  ['Corner', 'Cafe'],
  ['15/03/2024'],
  ['2', 'Tea', '10.000'],
  ['1', 'Rice', '25.000'],
  ['Subtotal', '35.000'],
  ['PB1', '10%', '3.500'],
  ['Total', '38.500'],
  ['Cash', '50.000'],
  ['Change', '11.500'],
];

test('a whole receipt is read into fields, each with its place on the page', () => {
  const words = page(receipt);
  const read = extract(words);
  expect(read.shop?.text).toBe('Corner Cafe');
  expect(read.date?.iso).toBe('2024-03-15');
  expect(read.items.map((i) => [i.name, i.quantity, i.amount.value])).toEqual([
    ['Tea', 2, 10000],
    ['Rice', 1, 25000],
  ]);
  expect([read.subtotal, read.tax, read.total, read.paid, read.change].map((m) => m?.value)).toEqual([
    35000, 3500, 38500, 50000, 11500,
  ]);
  const { x0, y0 } = words.find((w) => w.text === '38.500')!;
  expect(read.total?.box).toMatchObject({ x0, y0 });
});

test('of two totals, the one the sums support is kept', () => {
  const read = extract(
    page([
      ['Tea', '40.000'],
      ['TOTAL', '40.000'],
      ['TAX', '4.000'],
      ['TOTAL', '44.000'],
    ]),
  );
  expect(read.subtotal?.value).toBe(40000);
  expect(read.total?.value).toBe(44000);
});

test('nothing is invented for a page without amounts', () => {
  const read = extract(page([['hello', 'world']]));
  expect(read.items).toEqual([]);
  expect(read.total).toBeNull();
  expect(extract([]).total).toBeNull();
});
