// What the page knows about each document. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { canSkipReview, runChecks, type Check } from '../read/checks.ts';
import type { Reading, Word } from '../read/types.ts';

export interface Doc {
  id: number;
  name: string;
  file: File;
  status: 'waiting' | 'reading' | 'ready' | 'failed';
  problem: string;
  picture: string;
  width: number;
  height: number;
  words: Word[];
  reading: Reading | null;
  how: string;
  approved: boolean;
}

/** A document that has been read, so its reading is certain to be there. */
export type ReadDoc = Doc & { reading: Reading };
export const isRead = (doc: Doc): doc is ReadDoc => doc.status === 'ready' && doc.reading !== null;

export const newDoc = (id: number, file: File): Doc => ({
  id,
  name: file.name,
  file,
  status: 'waiting',
  problem: '',
  picture: '',
  width: 1,
  height: 1,
  words: [],
  reading: null,
  how: '',
  approved: false,
});

/** The day on this computer's own calendar. Early in the morning east of Greenwich, the UTC day is still yesterday. */
export function today(): string {
  const now = new Date();
  const two = (part: number) => String(part).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function checksFor(doc: ReadDoc, docs: Doc[]): Check[] {
  const others = docs.filter((other) => other.id !== doc.id).filter(isRead);
  return runChecks(
    doc.reading,
    others.map((other) => other.reading),
    today(),
  );
}

export type Standing = 'Waiting' | 'Reading' | 'Could not be read' | 'Approved' | 'Adds up' | 'Needs a look';

export function standingOf(doc: Doc, docs: Doc[]): Standing {
  if (doc.status === 'waiting') return 'Waiting';
  if (doc.status === 'reading') return 'Reading';
  if (!isRead(doc)) return 'Could not be read';
  if (doc.approved) return 'Approved';
  return canSkipReview(checksFor(doc, docs)) ? 'Adds up' : 'Needs a look';
}

export interface CurrencyTotal {
  code: string;
  documents: number;
  tax: number;
  total: number;
}

/** Amounts in different currencies are never added together. The line without a code can only be counted. */
export function totalsByCurrency(docs: Doc[]): CurrencyTotal[] {
  const totals = new Map<string, CurrencyTotal>();
  for (const { reading, approved } of docs) {
    if (!approved || !reading) continue;
    const { code } = reading.currency;
    const line = totals.get(code) ?? { code, documents: 0, tax: 0, total: 0 };
    line.documents++;
    line.tax += reading.tax?.value ?? 0;
    line.total += reading.total?.value ?? 0;
    totals.set(code, line);
  }
  return [...totals.values()].sort((a, b) => a.code.localeCompare(b.code));
}
