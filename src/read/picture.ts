// Prepares a photo for OCR. Written in plain code so the page and the measurement treat pictures the same way.
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { findPaper } from './paper.ts';
import type { Box } from './types.ts';

/** Red, green, blue and alpha for each pixel, as a canvas gives them. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

/** How one look at the page is prepared. */
export interface Look {
  /** Longest side of the paper, in pixels. Large keeps thin digits, small joins up dotted ones. */
  longSide: number;
  /** How far the printed lines fall for each pixel to the right. */
  tilt: number;
}

/** A grey picture for OCR, and the way back from a place on it to a place on the original. */
export interface Prepared {
  width: number;
  height: number;
  data: Uint8Array;
  toOriginal: (box: Box) => Box;
}

const MAX_ENLARGE = 2.5;
const WHITE = 235;

/** Running totals, so the average of any rectangle needs four lookups however large it is. */
class Brightness {
  readonly width: number;
  readonly height: number;
  private readonly totals: Float64Array;

  constructor({ width, height, data }: Pixels) {
    this.width = width;
    this.height = height;
    this.totals = new Float64Array((width + 1) * (height + 1));
    for (let y = 0; y < height; y++) {
      let row = 0;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        row += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        this.totals[(y + 1) * (width + 1) + x + 1] = this.totals[y * (width + 1) + x + 1] + row;
      }
    }
  }

  /** Average brightness from x0, y0 up to but not including x1, y1. */
  mean(x0: number, y0: number, x1: number, y1: number): number {
    const [t, stride] = [this.totals, this.width + 1];
    const sum = t[y1 * stride + x1] - t[y0 * stride + x1] - t[y1 * stride + x0] + t[y0 * stride + x0];
    return sum / ((x1 - x0) * (y1 - y0));
  }

  /** Average of the square around a place, cut off at the edges of the picture. */
  around(x: number, y: number, reach: number): number {
    const [px, py] = [Math.floor(x), Math.floor(y)];
    return this.mean(
      Math.max(0, px - reach),
      Math.max(0, py - reach),
      Math.min(this.width, px + reach + 1),
      Math.min(this.height, py + reach + 1),
    );
  }

  /** Brightness between pixels, blended from the four nearest. */
  between(x: number, y: number): number {
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [x1, y1] = [Math.min(this.width - 1, x0 + 1), Math.min(this.height - 1, y0 + 1)];
    const at = (px: number, py: number) => this.mean(px, py, px + 1, py + 1);
    const upper = at(x0, y0) * (1 - x + x0) + at(x1, y0) * (x - x0);
    const lower = at(x0, y1) * (1 - x + x0) + at(x1, y1) * (x - x0);
    return upper * (1 - y + y0) + lower * (y - y0);
  }
}

interface Sheet {
  onPaper: (x: number, y: number) => boolean;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function sheetOf(light: Brightness): Sheet {
  const cell = Math.max(4, Math.round(Math.max(light.width, light.height) / 96));
  const [columns, rows] = [Math.ceil(light.width / cell), Math.ceil(light.height / cell)];
  const data = new Float64Array(columns * rows);
  for (let i = 0; i < data.length; i++) {
    const [x, y] = [(i % columns) * cell, Math.floor(i / columns) * cell];
    data[i] = light.mean(x, y, Math.min(light.width, x + cell), Math.min(light.height, y + cell));
  }
  const paper = findPaper({ columns, rows, data });
  if (!paper) return { onPaper: () => true, left: 0, top: 0, right: light.width, bottom: light.height };
  const [xs, ys] = [new Set<number>(), new Set<number>()];
  paper.forEach((on, i) => on && xs.add(i % columns) && ys.add(Math.floor(i / columns)));
  return {
    onPaper: (x, y) => paper[Math.floor(y / cell) * columns + Math.floor(x / cell)] === 1,
    left: Math.min(...xs) * cell,
    top: Math.min(...ys) * cell,
    right: Math.min(light.width, (Math.max(...xs) + 1) * cell),
    bottom: Math.min(light.height, (Math.max(...ys) + 1) * cell),
  };
}

/** Makes faint print dark: the darkest hundredth of the page becomes black. */
function stretch(data: Uint8Array): void {
  const counts = new Uint32Array(256);
  data.forEach((v) => counts[v]++);
  let black = 0;
  for (let seen = 0; black < WHITE - 40 && seen < data.length / 100; black++) seen += counts[black];
  data.forEach((v, i) => (data[i] = Math.min(255, Math.max(0, ((v - black) / (WHITE - black)) * WHITE))));
}

/** Cuts out the paper, straightens and resizes it, and divides by the brightness nearby so that shadows fade away. */
export function prepare(source: Pixels, { longSide, tilt }: Look): Prepared {
  const light = new Brightness(source);
  const { onPaper, left, top, right, bottom } = sheetOf(light);
  const scale = Math.min(MAX_ENLARGE, longSide / Math.max(right - left, bottom - top));
  const [width, height] = [Math.round((right - left) * scale), Math.round((bottom - top) * scale)];
  const reach = Math.max(8, Math.round(Math.max(right - left, bottom - top) / 25));
  const middle = (left + right) / 2;
  const data = new Uint8Array(width * height).fill(WHITE);
  for (let i = 0; i < data.length; i++) {
    const x = ((i % width) + 0.5) / scale - 0.5 + left;
    const y = (Math.floor(i / width) + 0.5) / scale - 0.5 + top + tilt * (x - middle);
    if (x < 0 || y < 0 || x > light.width - 1 || y > light.height - 1 || !onPaper(x, y)) continue;
    const ink = scale < 0.7 ? light.around(x, y, Math.round(0.35 / scale)) : light.between(x, y);
    data[i] = Math.min(255, (ink / Math.max(light.around(x, y, reach), 1)) * WHITE);
  }
  stretch(data);
  const toOriginal = ({ x0, y0, x1, y1 }: Box): Box => {
    const [ox0, ox1] = [x0 / scale + left, x1 / scale + left];
    const drop = top + tilt * ((ox0 + ox1) / 2 - middle);
    return { x0: ox0, x1: ox1, y0: y0 / scale + drop, y1: y1 / scale + drop };
  };
  return { width, height, data, toOriginal };
}

/** The simplest picture format Tesseract accepts: a short text header, then one byte for each pixel. */
export function toPgm({ width, height, data }: Prepared): Uint8Array<ArrayBuffer> {
  const header = new TextEncoder().encode(`P5\n${width} ${height}\n255\n`);
  const file = new Uint8Array(header.length + data.length);
  file.set(header);
  file.set(data, header.length);
  return file;
}
