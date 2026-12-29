// Draws the pages of a PDF and finds the words in its text layer. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { getDocument, GlobalWorkerOptions, Util, type PDFPageProxy, type PageViewport } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ReadError } from '../read/file.ts';
import type { Word } from '../read/types.ts';

GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_PAGES = 5;
const PAGE_WIDTH = 1300;

type Drawing = (width: number, height: number) => [HTMLCanvasElement, CanvasRenderingContext2D];
interface Page {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  /** Where this page starts when all pages are placed under each other. */
  top: number;
}

/** A PDF gives runs of text. Each is cut at its spaces, sharing out the width by number of letters. */
async function wordsOf(page: PDFPageProxy, view: PageViewport, top: number): Promise<Word[]> {
  const { items } = await page.getTextContent();
  return items.flatMap((item) => {
    if (!('str' in item) || !item.str.trim()) return [];
    const [, , , , x, y] = Util.transform(view.transform, item.transform);
    const letter = (item.width * view.scale) / item.str.length;
    const height = item.height * view.scale;
    return [...item.str.matchAll(/\S+/g)].map((found) => ({
      text: found[0],
      confidence: 100,
      x0: x + found.index * letter,
      x1: x + (found.index + found[0].length) * letter,
      y0: top + y - height * 0.85,
      y1: top + y + height * 0.2,
    }));
  });
}

export async function loadPdf(data: Uint8Array, drawing: Drawing, ownFile: (path: string) => string) {
  const loading = getDocument({ data, wasmUrl: ownFile('pdf/'), standardFontDataUrl: ownFile('pdf-fonts/') });
  const file = await loading.promise.catch((cause: Error) => {
    const locked = cause.name === 'PasswordException';
    const says = locked ? 'This PDF is locked with a password.' : 'This PDF could not be opened. It may be damaged.';
    throw new ReadError(says, { cause });
  });
  const pages: Page[] = [];
  const words: Word[] = [];
  let top = 0;
  for (let number = 1; number <= Math.min(file.numPages, MAX_PAGES); number++) {
    const page = await file.getPage(number);
    const view = page.getViewport({ scale: PAGE_WIDTH / page.getViewport({ scale: 1 }).width });
    if (view.height > PAGE_WIDTH * 6) throw new ReadError('A page in this PDF is too long to read.');
    const [canvas, context] = drawing(view.width, view.height);
    await page.render({ canvas, canvasContext: context, viewport: view }).promise;
    words.push(...(await wordsOf(page, view, top)));
    pages.push({ canvas, context, top });
    top += canvas.height;
  }
  const total = file.numPages;
  await loading.destroy();
  return { pages, words, total };
}
