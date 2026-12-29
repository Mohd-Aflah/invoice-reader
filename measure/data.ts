// Downloads the CORD files, checks them and reads the receipts. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { asyncBufferFromFile, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import type { Label } from './cord.ts';

const REVISION = '7f0115a4b758a71d6473b8d085751692da2fef98';
const HOME = `https://huggingface.co/datasets/naver-clova-ix/cord-v2/resolve/${REVISION}/data`;

/** `train` is the part of the training split whose pictures were used to write the rules. */
export const SPLITS = {
  test: {
    file: 'test-00000-of-00001-9c204eb3f4e11791.parquet',
    sha256: '51c65f1788faff392abe2a0b55b023eb23e9be551c509138eaa3a832514224e7',
  },
  train: {
    file: 'train-00001-of-00004-7dbbe248962764c5.parquet',
    sha256: 'cce4def16a0d6a6c75f80be712f7494c56c318a8829b712f5c62650155c9e58e',
  },
} as const;
export type Split = keyof typeof SPLITS;

export interface Receipt {
  id: number;
  png: Uint8Array;
  label: Label;
}

/** Returns the path of the checked file, after downloading it if needed. */
async function download(split: Split): Promise<string> {
  const { file, sha256 } = SPLITS[split];
  const saved = fileURLToPath(new URL(`../.cache/${file}`, import.meta.url));
  if (!existsSync(saved)) {
    const response = await fetch(`${HOME}/${file}`);
    if (!response.ok || !response.body) throw new Error(`The dataset could not be downloaded (${response.status}).`);
    mkdirSync(dirname(saved), { recursive: true });
    await pipeline(response.body, createWriteStream(saved));
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(saved), hash);
  const found = hash.digest('hex');
  if (found !== sha256) throw new Error(`${file} is not the expected file. Its SHA-256 is ${found}.`);
  return saved;
}

/** Receipts `from` up to but not including `to`. */
export async function loadReceipts(split: Split, from: number, to: number): Promise<Receipt[]> {
  const file = await asyncBufferFromFile(await download(split));
  const rows = await parquetReadObjects({ file, compressors, utf8: false, rowStart: from, rowEnd: to });
  return rows.map((row, i) => ({
    id: from + i,
    png: (row.image as { bytes: Uint8Array }).bytes,
    label: JSON.parse(new TextDecoder().decode(row.ground_truth as Uint8Array)) as Label,
  }));
}
