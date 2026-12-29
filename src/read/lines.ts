// Groups words into printed lines and finds the amounts in them. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { looksLikeMoney, parseAmount } from './amounts.ts';
import { around, type Box, type Word } from './types.ts';

export interface Amount {
  value: number;
  box: Box;
  /** Written like a price, for example with a thousands mark, and not a bare count or code. */
  money: boolean;
}

export interface Line {
  words: Word[];
  box: Box;
}

const height = (b: Box) => b.y1 - b.y0;
const middle = (b: Box) => (b.y0 + b.y1) / 2;
const centre = (b: Box) => (b.x0 + b.x1) / 2;

/** How sharply the words fall into rows when the page is straightened by this slope. */
function sharpness(words: Word[], slope: number, band: number): number {
  const rows = new Map<number, number>();
  for (const word of words) {
    const place = (middle(word) - slope * centre(word)) / band;
    const row = Math.floor(place);
    rows.set(row, (rows.get(row) ?? 0) + 1 - (place - row));
    rows.set(row + 1, (rows.get(row + 1) ?? 0) + (place - row));
  }
  return [...rows.values()].reduce((all, n) => all + n * n, 0);
}

/** The slope of the printed lines, tried from about 9 degrees one way to 9 degrees the other. */
export function tiltOf(words: Word[]): number {
  if (!words.length) return 0;
  const heights = words.map(height).sort((a, b) => a - b);
  const band = Math.max(1, heights[heights.length >> 1] / 2);
  let best = 0;
  let most = sharpness(words, 0, band) * 1.02;
  for (let step = -32; step <= 32; step++) {
    const found = sharpness(words, step / 200, band);
    if (found > most) [best, most] = [step / 200, found];
  }
  return best;
}

/**
 * Photographed paper is tilted and curled. After allowing for the tilt, a line is followed from left to right: each
 * word joins the line whose last word is level with it.
 */
export function groupLines(words: Word[]): Line[] {
  const usable = words.filter((w) => w.text.trim() && w.x1 > w.x0 && w.y1 > w.y0);
  if (!usable.length) return [];
  const tilt = tiltOf(usable);
  const level = (b: Box) => middle(b) - tilt * centre(b);
  const drift = (a: Box, b: Box) => Math.abs(level(a) - level(b)) / Math.min(height(a), height(b));
  const rows: Word[][] = [];
  for (const word of usable.sort((a, b) => a.x0 - b.x0)) {
    let best: Word[] | undefined;
    for (const row of rows) {
      const gap = drift(row.at(-1)!, word);
      if (gap < 0.6 && (!best || gap < drift(best.at(-1)!, word))) best = row;
    }
    if (best) best.push(word);
    else rows.push([word]);
  }
  return rows.map((row) => ({ words: row, box: around(row) })).sort((a, b) => level(a.box) - level(b.box));
}

/** OCR may cut one number into pieces: "Rp" "43.636", or "43." "636". */
function belongTogether(left: Word, right: Word): boolean {
  if (right.x0 - left.x1 > height(left) * 1.2) return false;
  if (/^%/.test(right.text)) return /\d$/.test(left.text);
  if (/^(?:rp\.?|idr|[$€£₹]|-)$/i.test(left.text)) return /^-?\d/.test(right.text);
  return /\d[.,]$/.test(left.text)
    ? /^\d{2,3}\b/.test(right.text)
    : /\d$/.test(left.text) && /^[.,]\d/.test(right.text);
}

/** Splits a line into its amounts, from left to right, and the words around them. */
export function splitLine(line: Line): { amounts: Amount[]; text: string; lastLabel: string } {
  const joined: Word[] = [];
  for (const word of line.words) {
    const last = joined.at(-1);
    if (last && belongTogether(last, word))
      joined[joined.length - 1] = { ...last, ...around([last, word]), text: last.text + word.text };
    else joined.push(word);
  }
  const amounts: Amount[] = [];
  const runs: string[][] = [[]];
  for (const word of joined) {
    const value = parseAmount(word.text);
    if (value === null) runs.at(-1)!.push(word.text);
    else {
      amounts.push({ value, box: around([word]), money: looksLikeMoney(word.text) });
      runs.push([]);
    }
  }
  return { amounts, text: runs.flat().join(' '), lastLabel: (runs.at(-2) ?? []).join(' ') };
}
