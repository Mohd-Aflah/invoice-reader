// Joins the parts of one split into the result file that the README and the page use: node measure/combine.ts test
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { SPLITS } from './data.ts';
import { summarise, type Row } from './score.ts';

const split = process.argv[2] ?? '';
if (!Object.hasOwn(SPLITS, split)) throw new Error('Usage: node measure/combine.ts test|train');
const folder = new URL('../.cache/parts/', import.meta.url);
const parts = readdirSync(folder).filter((name) => name.startsWith(`${split}-`));
const rows = parts.flatMap((name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8')) as Row[]);
rows.sort((a, b) => a.id - b.id);
if (new Set(rows.map((row) => row.id)).size !== 100) throw new Error(`Expected 100 receipts, found ${rows.length}.`);
const result = { split, measured: new Date().toISOString().slice(0, 10), summary: summarise(rows), rows };
writeFileSync(new URL(`../results/${split}.json`, import.meta.url), `${JSON.stringify(result)}\n`);
console.log(JSON.stringify(result.summary, null, 1));
