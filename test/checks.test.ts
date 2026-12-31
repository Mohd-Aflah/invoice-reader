import { expect, test } from 'vitest';
import { addsUp, canSkipReview, checkFigures, runChecks, type Figures } from '../src/read/checks.ts';
import { toCsv } from '../src/read/csv.ts';
import type { Reading } from '../src/read/types.ts';

const TODAY = '2026-12-30';
const none: Figures = {
  subtotal: null,
  discount: null,
  service: null,
  tax: null,
  rounding: null,
  total: null,
  paid: null,
  change: null,
  items: [],
};
const results = (figures: Partial<Figures>) =>
  Object.fromEntries(checkFigures({ ...none, ...figures }).map((check) => [check.id, check.result]));

const money = (value: number) => ({ value });
const reading = (changes: Partial<Reading> = {}): Reading => ({
  shop: { text: 'Corner Cafe' },
  date: { iso: '2026-03-15', unsure: false },
  currency: { code: 'IDR', unsure: false },
  items: [{ name: 'Tea', quantity: 2, amount: money(35000) }],
  subtotal: money(35000),
  discount: null,
  service: null,
  tax: money(3500),
  rounding: null,
  total: money(38500),
  paid: null,
  change: null,
  ...changes,
});
const checkOf = (id: string, read: Reading, others: Reading[] = []) =>
  runChecks(read, others, TODAY).find((check) => check.id === id)!;

test('items are compared with the subtotal', () => {
  expect(results({ items: [10, 25], subtotal: 35 }).items).toBe('pass');
  expect(results({ items: [10, 24], subtotal: 35 }).items).toBe('fail');
  expect(results({ items: [10, 25] }).items).toBe('unknown');
  expect(results({ subtotal: 35 }).items).toBe('unknown');
});

test('the total is built from the subtotal, tax, service, discount and rounding', () => {
  expect(results({ subtotal: 100, tax: 10, service: 5, discount: -20, rounding: -1, total: 94 }).total).toBe('pass');
  expect(results({ subtotal: 100, tax: 10, total: 120 }).total).toBe('fail');
  expect(results({ items: [40, 60], total: 100 }).total).toBe('pass');
  expect(results({ total: 100 }).total).toBe('unknown');
  expect(results({ subtotal: 100 }).total).toBe('unknown');
});

test('a total that ignores a printed tax is not confirmed', () => {
  expect(results({ subtotal: 100, tax: 10, total: 100 }).total).toBe('unknown');
});

test('paid minus change must be the total', () => {
  expect(results({ paid: 50000, change: 11500, total: 38500 }).paid).toBe('pass');
  expect(results({ paid: 50000, change: -11500, total: 38500 }).paid).toBe('pass');
  expect(results({ paid: 50000, change: 1500, total: 38500 }).paid).toBe('fail');
  expect(results({ change: 11500, total: 38500 }).paid).toBe('unknown');
});

test('rounding is allowed for, a wrong digit is not', () => {
  expect(results({ subtotal: 40909, tax: 4090, total: 45000 }).total).toBe('pass');
  expect(results({ subtotal: 40909, tax: 4091, total: 45010 }).total).toBe('fail');
  expect(results({ subtotal: 10.1, tax: 1.01, total: 11.12 }).total).toBe('pass');
  expect(results({ subtotal: 10.1, tax: 1.01, total: 11.21 }).total).toBe('fail');
});

test('a sum that fails says which numbers disagree, whole amounts without cents and the others with two', () => {
  const says = (figures: Partial<Figures>) =>
    Object.fromEntries(checkFigures({ ...none, ...figures }).map((check) => [check.id, check.says]));
  expect(says({ items: [30000], subtotal: 35000 }).items).toBe(
    'The items add up to 30,000, but the subtotal is 35,000.',
  );
  expect(says({ subtotal: 1250, tax: 62.5, total: 1300 }).total).toBe(
    'The subtotal, tax, service and discount give 1,312.50, not 1,300.',
  );
  expect(says({ paid: 10, change: 3.5, total: 6.8 }).paid).toBe('Paid minus change is 6.50, but the total is 6.80.');
});

test('a document adds up when a sum confirms the total and none contradicts it', () => {
  const verdict = (figures: Partial<Figures>) => addsUp(checkFigures({ ...none, ...figures }));
  expect(verdict({ subtotal: 100, tax: 10, total: 110 })).toBe(true);
  expect(verdict({ items: [100], subtotal: 100 })).toBe(false);
  expect(verdict({ items: [90], subtotal: 100, tax: 10, total: 110 })).toBe(false);
  expect(verdict({ subtotal: 100, tax: 10, total: 110, paid: 200, change: 80 })).toBe(false);
});

test('dates are checked against today', () => {
  expect(checkOf('date', reading()).result).toBe('pass');
  expect(checkOf('date', reading({ date: { iso: '2027-01-02', unsure: false } })).result).toBe('fail');
  expect(checkOf('date', reading({ date: { iso: '1999-01-02', unsure: false } })).result).toBe('fail');
  expect(checkOf('date', reading({ date: { iso: '2026-03-04', unsure: true } }))).toMatchObject({
    result: 'unknown',
    ask: true,
  });
  expect(checkOf('date', reading({ date: null })).result).toBe('unknown');
});

test('a receipt dated today is possible, one dated tomorrow is not', () => {
  const dated = (iso: string) => checkOf('date', reading({ date: { iso, unsure: false } })).result;
  expect(dated(TODAY)).toBe('pass');
  expect(dated('2026-12-31')).toBe('fail');
});

test('a copy is found, and a second photo with another shop text is left to a person', () => {
  expect(checkOf('copy', reading()).result).toBe('pass');
  expect(checkOf('copy', reading(), [reading({ shop: { text: 'CORNER cafe.' } })]).result).toBe('fail');
  const blurred = reading({ shop: { text: 'C0rner Gafe' } });
  expect(checkOf('copy', reading(), [blurred])).toMatchObject({ result: 'unknown', ask: true });
  expect(checkOf('copy', reading(), [reading({ total: money(9) })]).result).toBe('pass');
  expect(checkOf('copy', reading({ date: null }), [reading()]).result).toBe('unknown');
});

test('only a document with nothing left to settle may skip review', () => {
  const skip = (read: Reading, others: Reading[] = []) => canSkipReview(runChecks(read, others, TODAY));
  expect(skip(reading())).toBe(true);
  expect(skip(reading({ total: money(38600) }))).toBe(false);
  expect(skip(reading({ currency: { code: 'USD', unsure: true } }))).toBe(false);
  expect(skip(reading(), [reading()])).toBe(false);
});

test('text that a spreadsheet would run is kept as text', () => {
  const evil = ['=HYPERLINK("http://x")', '+1', '-1', '@SUM(A1)', '\t=1', '\u200b=1', '＝1'];
  const items = evil.map((name) => ({ name, quantity: 1, amount: money(1) }));
  const rows = toCsv([{ file: '=cmd.jpg', reading: reading({ items, shop: { text: 'A, "B"\nC' } }) }]);
  expect(rows).toContain(`"'=HYPERLINK(""http://x"")"`);
  for (const name of evil.slice(1)) expect(rows).toContain(`'${name}`);
  expect(rows).toContain(`'=cmd.jpg,"A, ""B""\nC"`);
});

test('numbers stay numbers, and only one row carries the totals', () => {
  const discount = { name: 'Member', quantity: null, amount: money(-500) };
  const lines = toCsv([{ file: 'a.jpg', reading: reading({ items: [discount] }) }]).split('\r\n');
  expect(lines[0].startsWith('\uFEFFFile,')).toBe(true);
  expect(lines[1]).toBe('a.jpg,Corner Cafe,2026-03-15,IDR,Document total,,,35000,,,3500,,38500');
  expect(lines[2]).toBe('a.jpg,Corner Cafe,2026-03-15,IDR,Member,,-500,,,,,,');
});
