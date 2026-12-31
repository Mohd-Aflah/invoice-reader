import { afterEach, expect, test, vi } from 'vitest';
import { marksOf, typedAmount } from '../src/page/Fields.tsx';
import { checksFor, newDoc, standingOf, today, totalsByCurrency, type Doc } from '../src/page/state.ts';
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

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test("today is the day on the reader's own calendar, so a receipt dated today is never in the future", () => {
  vi.stubEnv('TZ', 'Asia/Jakarta');
  vi.useFakeTimers({ now: new Date('2026-03-04T17:30:00Z') }); // half past midnight on 5 March in Jakarta
  expect(new Date().getHours()).toBe(0); // the test is only worth something if the clock really is Jakarta's
  expect(today()).toBe('2026-03-05');
  const dated = { ...doc(1), reading: { ...reading, date: { iso: '2026-03-05', unsure: false } } };
  const dateCheck = () => checksFor(dated, [dated]).find((check) => check.id === 'date')?.says;
  expect(dateCheck()).toBe('2026-03-05 is a possible date.');
  expect(standingOf(dated, [dated])).toBe('Adds up');

  vi.stubEnv('TZ', 'America/Los_Angeles');
  vi.setSystemTime(new Date('2026-03-05T04:30:00Z')); // still the evening of 4 March in Los Angeles
  expect(today()).toBe('2026-03-04');
  expect(dateCheck()).toBe('2026-03-05 is in the future.');
  expect(standingOf(dated, [dated])).toBe('Needs a look');
});
