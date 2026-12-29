// Reads one picture: look, extract, check, and look again when the sums do not agree.
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { addsUp, checkFigures, figuresOf } from './checks.ts';
import { extract } from './extract.ts';
import { tiltOf } from './lines.ts';
import { prepare, toPgm, type Pixels } from './picture.ts';
import type { Box, Reading, Word } from './types.ts';

/** The parts of a Tesseract result that are used. The page and the measurement each start their own worker. */
export interface OcrPage {
  blocks: { paragraphs: { lines: { words: { text: string; confidence: number; bbox: Box }[] }[] }[] }[] | null;
}
export type Recognise = (picture: Uint8Array<ArrayBuffer>) => Promise<OcrPage>;

export interface ReadResult {
  words: Word[];
  /** What the first look saw, whichever look was kept. */
  firstWords: Word[];
  reading: Reading;
  /** 2 when the first look did not add up and the page was read again. */
  looks: 1 | 2;
}

/** Tesseract's setting for one block of text, which suits receipts because it keeps label and price on one line. */
export const OCR_SETTINGS = { tessedit_pageseg_mode: '6' } as const;

const agrees = (reading: Reading) => addsUp(checkFigures(figuresOf(reading)));

export async function readPicture(pixels: Pixels, recognise: Recognise): Promise<ReadResult> {
  const look = async (longSide: number, tilt: number) => {
    const picture = prepare(pixels, { longSide, tilt });
    const page = await recognise(toPgm(picture));
    const found = (page.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)));
    return found.map(({ text, confidence, bbox }): Word => ({ text, confidence, ...picture.toOriginal(bbox) }));
  };
  const words = await look(2000, 0);
  const first: ReadResult = { words, firstWords: words, reading: extract(words), looks: 1 };
  if (agrees(first.reading)) return first;
  // Small and straightened, which joins up dotted print and helps with tilted pages.
  const again = await look(1250, tiltOf(words.filter((w) => w.confidence > 50)));
  const second: ReadResult = { words: again, firstWords: words, reading: extract(again), looks: 2 };
  return agrees(second.reading) ? second : { ...first, looks: 2 };
}
