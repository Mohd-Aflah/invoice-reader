import { expect, test } from 'vitest';
import { marksOf, typedAmount } from '../src/page/Fields.tsx';
import { newDoc, standingOf, totalsByCurrency, type Doc } from '../src/page/state.ts';
import { extract } from '../src/read/extract.ts';
import { page } from './page.ts';

const reading = extract(
  page([
    ['Tea', '40.000'],
    ['Subtotal', '40.000'],
    ['PB1', '4.000'],
    ['Total', '44.000'],
  ]),
);
const doc = (id: number, changes: Partial<Doc> = {}): Doc => ({
  ...newDoc(id, new File([], `${id}.jpg`)),
  status: 'ready',
  reading,
  ...changes,
});

test('a typed amount is read like a printed one, and nonsense is refused', () => {
  expect(typedAmount('1,250.00')).toEqual({ value: 1250 });
  expect(typedAmount(' ')).toBeNull();
  expect(typedAmount('about ten')).toBeUndefined();
});

test('every value that was read has a mark, and typed values have none', () => {
  expect(marksOf(reading).map((mark) => mark.field)).toEqual(['item-0', 'subtotal', 'tax', 'total']);
  expect(marksOf({ ...reading, total: { value: 1 } }).some((mark) => mark.field === 'total')).toBe(false);
});

test('correcting a wrong digit turns a doubtful document into one that adds up', () => {
  const wrong = doc(1, { reading: { ...reading, total: { value: 94000 } } });
  expect(standingOf(wrong, [wrong])).toBe('Needs a look');
  const right = { ...wrong, reading: { ...reading, total: typedAmount('44.000')! } };
  expect(standingOf(right, [right])).toBe('Adds up');
  expect(standingOf(doc(2, { status: 'failed', reading: null }), [])).toBe('Could not be read');
});

test('approved documents are totalled for each currency, and never across them', () => {
  const pounds = { ...reading, currency: { code: 'GBP', unsure: false }, total: { value: 12.5 }, tax: null };
  const docs = [
    doc(1, { approved: true }),
    doc(2, { approved: true }),
    doc(3, { approved: true, reading: pounds }),
    doc(4),
  ];
  expect(totalsByCurrency(docs)).toEqual([
    { code: 'GBP', documents: 1, tax: 0, total: 12.5 },
    { code: 'IDR', documents: 2, tax: 8000, total: 88000 },
  ]);
});
