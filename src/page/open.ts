// Opens a file in the browser and reads it on this device. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { createWorker, type Worker } from 'tesseract.js';
import { extract } from '../read/extract.ts';
import { kindOf, ReadError } from '../read/file.ts';
import { OCR_SETTINGS, readPicture } from '../read/read.ts';
import type { Reading, Word } from '../read/types.ts';

export interface Opened {
  /** Address of the picture to show, which only exists in this tab. */
  picture: string;
  width: number;
  height: number;
  words: Word[];
  reading: Reading;
  /** How it was read, in plain words. */
  how: string;
}

/** Larger photos are reduced to this first, which keeps memory in hand on phones. */
const MAX_SIDE = 4200;
/** A PDF with fewer letters than this is treated as a scan. */
const MIN_LETTERS = 30;

const ownFile = (path: string) => new URL(`ocr/${path}`, document.baseURI).href;

let starting: Promise<Worker> | null = null;

async function startWorker(): Promise<Worker> {
  const worker = await createWorker('eng', 1, {
    workerPath: ownFile('worker.min.js'),
    corePath: ownFile('').replace(/\/$/, ''),
    langPath: ownFile('').replace(/\/$/, ''),
    workerBlobURL: false,
    cacheMethod: 'none',
  });
  await worker.setParameters(OCR_SETTINGS as object);
  return worker;
}

async function recognise(picture: Uint8Array<ArrayBuffer>) {
  starting ??= startWorker();
  try {
    const worker = await starting;
    return (await worker.recognize(new Blob([picture]), {}, { blocks: true })).data;
  } catch (cause) {
    starting = null;
    throw new ReadError('The text reader could not start. Reload the page and try again.', { cause });
  }
}

const toUrl = (canvas: HTMLCanvasElement) =>
  new Promise<string>((done, fail) =>
    canvas.toBlob(
      (blob) => (blob ? done(URL.createObjectURL(blob)) : fail(new ReadError('This page could not be drawn.'))),
      'image/jpeg',
      0.9,
    ),
  );

function drawing(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.round(width), Math.round(height)];
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new ReadError('This browser could not make room for the picture. Try a smaller one.');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return [canvas, context];
}

async function readCanvas(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): Promise<Opened> {
  const { width, height } = canvas;
  const { words, reading, looks } = await readPicture(context.getImageData(0, 0, width, height), recognise);
  const how = looks === 1 ? 'Read by OCR.' : 'Read by OCR twice, because the first reading did not add up.';
  return { picture: await toUrl(canvas), width, height, words, reading, how };
}

async function openPicture(file: Blob): Promise<Opened> {
  const bitmap = await createImageBitmap(file).catch((cause) => {
    throw new ReadError('This picture could not be opened. The file may be damaged.', { cause });
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const [canvas, context] = drawing(bitmap.width * scale, bitmap.height * scale);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return readCanvas(canvas, context);
}

async function openPdf(bytes: Uint8Array): Promise<Opened> {
  const { loadPdf } = await import('./pdf.ts');
  const { pages, words, total } = await loadPdf(bytes, drawing, ownFile);
  if (words.reduce((all, word) => all + word.text.length, 0) < MIN_LETTERS) {
    const [first] = pages;
    const opened = await readCanvas(first.canvas, first.context);
    return total === 1 ? opened : { ...opened, how: `${opened.how} Only the first of ${total} pages was read.` };
  }
  const height = pages.reduce((all, page) => all + page.canvas.height, 0);
  const [canvas, context] = drawing(pages[0].canvas.width, height);
  for (const page of pages) context.drawImage(page.canvas, 0, page.top);
  const skipped = total > pages.length ? ` Only the first ${pages.length} of ${total} pages were read.` : '';
  const how = `Read from the text inside the PDF, without OCR.${skipped}`;
  return { picture: await toUrl(canvas), width: canvas.width, height, words, reading: extract(words), how };
}

export async function openFile(file: File): Promise<Opened> {
  const bytes = new Uint8Array(await file.slice(0, 20 * 1024 * 1024 + 1).arrayBuffer());
  return kindOf(bytes) === 'pdf' ? openPdf(bytes) : openPicture(new Blob([bytes]));
}
