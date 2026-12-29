import { expect, test } from 'vitest';
import { kindOf, MAX_BYTES, pictureSize } from '../src/read/file.ts';
import { prepare, toPgm, type Pixels } from '../src/read/picture.ts';
import { readPicture, type OcrPage } from '../src/read/read.ts';
import type { Word } from '../src/read/types.ts';
import { page } from './page.ts';

const bytes = (...parts: (string | number[])[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));
const png = (width: number[], height: number[]) => bytes('\x89PNG\r\n\x1a\n', [0, 0, 0, 13], 'IHDR', width, height);

test('files are recognised by their content', () => {
  expect(kindOf(bytes('%PDF-1.7'))).toBe('pdf');
  expect(kindOf(png([0, 0, 3, 0], [0, 0, 4, 0]))).toBe('picture');
  expect(() => kindOf(bytes('<html>'))).toThrow('not a JPEG, PNG, WebP or PDF');
  expect(() => kindOf(bytes())).toThrow('empty');
});

test('the size is taken from the header of each kind of picture', () => {
  expect(pictureSize(png([0, 0, 3, 0], [0, 0, 4, 0]))).toEqual([768, 1024]);
  const jpeg = bytes('\xff\xd8\xff\xe0', [0, 4, 1, 2], [0xff, 0xc0, 0, 17, 8, 2, 0, 1, 0], new Array(12).fill(0));
  expect(pictureSize(jpeg)).toEqual([256, 512]);
  const webp = bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8X', [10, 0, 0, 0, 0, 0, 0, 0], [0xff, 3, 0], [0xff, 1, 0]);
  expect(pictureSize(webp)).toEqual([1024, 512]);
});

test('oversized and damaged files get a clear message before they are opened', () => {
  const large = new Uint8Array(MAX_BYTES + 1);
  expect(() => kindOf(large)).toThrow('over 20 MB');
  expect(() => kindOf(png([0, 1, 0, 0], [0, 1, 0, 0]))).toThrow('over 60 million pixels');
  expect(() => kindOf(png([0, 0, 0, 0], [0, 0, 1, 0]))).toThrow('may be damaged');
  expect(() => kindOf(bytes('\xff\xd8\xff\xe0', [0, 4]))).toThrow('may be damaged');
});

/** A light sheet on a dark table, with one dark bar where print would be. */
function photo(): Pixels {
  const [width, height] = [200, 300];
  const data = new Uint8Array(width * height * 4).fill(255);
  for (let i = 0; i < width * height; i++) {
    const [x, y] = [i % width, Math.floor(i / width)];
    const paper = x > 50 && x < 150 && y > 60 && y < 240;
    const ink = x > 80 && x < 120 && y > 145 && y < 151;
    data.fill(ink ? 20 : paper ? 220 : 60, i * 4, i * 4 + 3);
  }
  return { width, height, data };
}

test('the sheet is cut out, and places on it lead back to the photo', () => {
  const ready = prepare(photo(), { longSide: 2000, tilt: 0 });
  expect(ready.width / ready.height).toBeLessThan(0.65);
  // Down the middle of the sheet, the bar is the only print.
  const x = ready.width >> 1;
  const column = Array.from({ length: ready.height }, (_, y) => ready.data[y * ready.width + x]).slice(100, -100);
  const y = column.indexOf(Math.min(...column)) + 100;
  const place = ready.toOriginal({ x0: x, y0: y, x1: x + 1, y1: y + 1 });
  expect(Math.abs(place.x0 - 100)).toBeLessThan(6);
  expect(Math.abs(place.y0 - 148)).toBeLessThan(6);
  expect(new TextDecoder().decode(toPgm(ready).slice(0, 2))).toBe('P5');
});

const ocr = (words: Word[]): OcrPage => ({
  blocks: [{ paragraphs: [{ lines: [{ words: words.map((w) => ({ text: w.text, confidence: 95, bbox: w })) }] }] }],
});
const good = page([
  ['Tea', '40.000'],
  ['Subtotal', '40.000'],
  ['Tax', '4.000'],
  ['Total', '44.000'],
]);
const bad = page([
  ['Tea', '40.000'],
  ['Subtotal', '40.000'],
  ['Tax', '4.000'],
  ['Total', '94.000'],
]);

async function readWith(looks: Word[][]) {
  let used = 0;
  const result = await readPicture(photo(), async () => ocr(looks[used++]));
  return { used, looks: result.looks, total: result.reading.total?.value };
}

test('a page is read again only when the sums do not agree', async () => {
  expect(await readWith([good])).toEqual({ used: 1, looks: 1, total: 44000 });
  expect(await readWith([bad, good])).toEqual({ used: 2, looks: 2, total: 44000 });
  expect(await readWith([bad, page([['blur']])])).toEqual({ used: 2, looks: 2, total: 94000 });
});
