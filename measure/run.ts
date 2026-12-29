// Reads one part of a split and saves what was found: node measure/run.ts test 0 3
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { PNG } from 'pngjs';
import { createWorker, type Worker } from 'tesseract.js';
import { extract } from '../src/read/extract.ts';
import { OCR_SETTINGS, readPicture } from '../src/read/read.ts';
import { labelledWords, truthOf } from './cord.ts';
import { loadReceipts, SPLITS, type Receipt, type Split } from './data.ts';
import { baselines, found, type Row } from './score.ts';

/** Both splits are measured on their first 100 receipts. */
const RECEIPTS = 100;

function options(): { split: Split; part: number; parts: number } {
  const [split, part, parts] = process.argv.slice(2);
  const whole = /^\d$/.test(part ?? '') && /^[1-9]$/.test(parts ?? '') && Number(part) < Number(parts);
  if (!Object.hasOwn(SPLITS, split ?? '') || !whole)
    throw new Error('Usage: node measure/run.ts test|train PART PARTS');
  return { split: split as Split, part: Number(part), parts: Number(parts) };
}

async function measure(worker: Worker, { id, png, label }: Receipt): Promise<Row> {
  const start = performance.now();
  const { reading, looks, firstWords } = await readPicture(PNG.sync.read(Buffer.from(png)), async (picture) => {
    return (await worker.recognize(Buffer.from(picture), {}, { blocks: true })).data;
  });
  const seconds = Math.round((performance.now() - start) / 100) / 10;
  const typed = found(extract(labelledWords(label)));
  return { id, truth: truthOf(label), photo: { ...found(reading), looks, seconds }, typed, ...baselines(firstWords) };
}

const { split, part, parts } = options();
const [from, to] = [part, part + 1].map((n) => Math.floor((n * RECEIPTS) / parts));
const receipts = await loadReceipts(split, from, to);
const language = dirname(createRequire(import.meta.url).resolve('@tesseract.js-data/eng/package.json'));
const worker = await createWorker('eng', 1, { langPath: join(language, '4.0.0_best_int'), cacheMethod: 'none' });
await worker.setParameters(OCR_SETTINGS as object);
const rows: Row[] = [];
for (const receipt of receipts) rows.push(await measure(worker, receipt));
await worker.terminate();

const folder = new URL('../.cache/parts/', import.meta.url);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL(`${split}-${part}.json`, folder), JSON.stringify(rows));
console.log(`Read ${rows.length} receipts of the ${split} split.`);
