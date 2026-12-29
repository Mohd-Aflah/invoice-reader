// Decides whether a file can be read, from its own bytes. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

export type Kind = 'pdf' | 'picture';

/** A problem worth showing to the person as it is. */
export class ReadError extends Error {}

export const MAX_BYTES = 20 * 1024 * 1024;
export const MAX_PIXELS = 60_000_000;
const DAMAGED = 'This picture could not be opened. The file may be damaged.';

type Size = [width: number, height: number];

const starts = (bytes: Uint8Array, text: string, at = 0) =>
  [...text].every((letter, i) => bytes[at + i] === letter.charCodeAt(0));

/** A JPEG is a chain of blocks. The one that starts a frame holds the size. */
function jpegSize(view: DataView): Size | null {
  let at = 2;
  while (at + 9 < view.byteLength && view.getUint8(at) === 0xff) {
    const mark = view.getUint8(at + 1);
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark))
      return [view.getUint16(at + 7), view.getUint16(at + 5)];
    at += mark === 0xff ? 1 : 2 + view.getUint16(at + 2);
  }
  return null;
}

function webpSize(bytes: Uint8Array, view: DataView): Size | null {
  if (view.byteLength < 30) return null;
  if (starts(bytes, 'VP8X', 12))
    return [(view.getUint32(24, true) & 0xffffff) + 1, (view.getUint32(26, true) >>> 8) + 1];
  if (starts(bytes, 'VP8L', 12)) {
    const packed = view.getUint32(21, true);
    return [(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1];
  }
  return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
}

/** The size a picture says it has. Read before opening it, because a tiny file can unpack to billions of pixels. */
export function pictureSize(bytes: Uint8Array): Size | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (starts(bytes, '\x89PNG\r\n\x1a\n')) return bytes.length < 24 ? null : [view.getUint32(16), view.getUint32(20)];
  if (starts(bytes, '\xff\xd8\xff')) return jpegSize(view);
  return webpSize(bytes, view);
}

/** The name and type a file claims to have are ignored, because either can be wrong. */
export function kindOf(bytes: Uint8Array): Kind {
  if (!bytes.length) throw new ReadError('This file is empty.');
  if (bytes.length > MAX_BYTES) throw new ReadError('This file is over 20 MB. Use a smaller photo or fewer pages.');
  if (starts(bytes, '%PDF-')) return 'pdf';
  const known = ['\xff\xd8\xff', '\x89PNG\r\n\x1a\n'].some((mark) => starts(bytes, mark));
  if (!known && !(starts(bytes, 'RIFF') && starts(bytes, 'WEBP', 8)))
    throw new ReadError('This is not a JPEG, PNG, WebP or PDF file.');
  const size = pictureSize(bytes);
  if (!size || !size[0] || !size[1]) throw new ReadError(DAMAGED);
  if (size[0] * size[1] > MAX_PIXELS)
    throw new ReadError('This picture has over 60 million pixels. Use a smaller one.');
  return 'picture';
}
