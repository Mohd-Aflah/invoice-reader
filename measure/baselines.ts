// Two simple ways to find a total without any arithmetic, to compare with. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { toRows, totalClaims } from '../src/read/extract.ts';
import type { Word } from '../src/read/types.ts';

/** The same labels as the real reader, but the strongest label simply wins, and the lower line on a tie. */
export function strongestLabel(words: Word[]): number | null {
  const claims = totalClaims(toRows(words));
  return (
    claims.reduce<(typeof claims)[number] | null>((a, b) => (a && a.strength > b.strength ? a : b), null)?.money
      .value ?? null
  );
}

/** The largest number on the receipt that is written like a price. */
export function largestAmount(words: Word[]): number | null {
  const amounts = toRows(words).flatMap((row) => row.amounts.filter((a) => a.money).map((a) => a.value));
  return amounts.length ? Math.max(...amounts) : null;
}
