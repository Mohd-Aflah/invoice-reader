import { expect, test } from 'vitest';
import { baselines, found, matches, summarise, type Row } from '../measure/score.ts';
import { truthNumber, truthOf } from '../measure/cord.ts';
import { share } from '../measure/stats.ts';
import { extract } from '../src/read/extract.ts';
import { page } from './page.ts';

test('printed values are read from the labels', () => {
  expect(truthNumber('Rp 43.636')).toBe(43636);
  expect(truthNumber('9.500,00')).toBe(9500);
  expect(truthNumber(['1,346,000', '5'])).toBe(1346000);
  expect(truthNumber(undefined)).toBeNull();
  const label = { valid_line: [], gt_parse: { menu: { price: '15000' }, total: { total_price: '15000' } } };
  expect(truthOf(label)).toEqual({ total: 15000, subtotal: null, tax: null, prices: [15000] });
});

test('repeated prices count once each', () => {
  expect(matches([5, 5, 7], [5, 7, 7])).toBe(2);
});

test('ranges stay inside 0 and 1, and zero errors is not taken as proof', () => {
  expect(share(0, 40).range[0]).toBe(0);
  expect(share(0, 40).range[1]).toBeCloseTo(0.0876, 3);
  expect(share(50, 100).range.map((v) => +v.toFixed(3))).toEqual([0.404, 0.596]);
});

test('the simple methods do not use the sums', () => {
  const words = page([
    ['Tea', '40.000'],
    ['TOTAL', '40.000'],
    ['TAX', '4.000'],
    ['TOTAL', '44.000'],
    ['Cash', '50.000'],
  ]);
  expect(baselines(words)).toEqual({ label: 44000, largest: 50000 });
});

test('a wrong total that adds up is counted as an error that slips through', () => {
  const words = page([
    ['Tea', '40.000'],
    ['Subtotal', '40.000'],
    ['Total', '40.000'],
  ]);
  const row = (id: number, total: number | null): Row => {
    const read = found(extract(words));
    const truth = { total, subtotal: 40000, tax: null, prices: [40000] };
    return { id, truth, photo: { ...read, looks: 1, seconds: 1 }, typed: read, label: 40000, largest: 40000 };
  };
  const { photo, withTotal, receipts } = summarise([row(0, 40000), row(1, 44000), row(2, null)]);
  expect([receipts, withTotal]).toEqual([3, 2]);
  expect(photo.addsUp.count).toBe(2);
  expect(photo.addsUpButWrong).toMatchObject({ count: 1, of: 2 });
  expect(photo.total).toMatchObject({ count: 1, of: 2 });
});
