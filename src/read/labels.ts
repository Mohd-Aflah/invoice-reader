// Decides what a line is about from the words beside its amount. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

export type Role =
  'count' | 'change' | 'rounding' | 'discount' | 'subtotal' | 'tax' | 'service' | 'cash' | 'card' | 'total';

/** Words that name each kind of line, in English and Indonesian. The first kind that fits wins, so order matters. */
const WORDS: [Role, string][] = [
  ['count', 'item items qty pcs lines'],
  ['change', 'change changed changing changedue kembali kembalian cg'],
  ['rounding', 'rounding rounded round pembulatan'],
  ['discount', 'discount disc diskon potongan promo hemat savings'],
  ['subtotal', 'subtotal subttl subtl dpp taxable'],
  ['tax', 'tax pb ppn pajak vat gst cgst sgst igst tx pbjt'],
  ['service', 'service services svc sc serv servi delivery shipping tip gratuity'],
  ['cash', 'cash tunai tendered bayar dibayar pembayaran paid cashidr'],
  ['card', 'card debit debet credit creditcard kredit visa mastercard gopay ovo flazz voucher coupon kupon payment'],
  ['total', 'total grandtotal tl due du jumlah netto amount'],
];

const PHRASES: [RegExp, Role][] = [
  [/\bitems? total\b|\bsub\w* total\b|\btotal sub\b|\bbefore rounding\b|\bnet sales\b|\bharga jual\b/, 'subtotal'],
  [/\btotal\b.*\bincl/, 'total'],
  [/\btotal bayar\b|\bamount due\b|\bbalance due\b/, 'total'],
  [/\b[pf] rest/, 'tax'],
];

/** True when the words are the same, or differ by one letter and are long enough for that to be an OCR slip. */
export function almostSame(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  return short.slice(i + (short.length === long.length ? 1 : 0)) === long.slice(i + 1);
}

function letters(text: string): string {
  const repaired = text.toLowerCase().replace(/(?<=[a-z])[015](?=[a-z])/g, (d) => ({ 0: 'o', 1: 'l', 5: 's' })[d]!);
  return repaired.replace(/[^a-z]+/g, ' ').trim();
}

export function roleOf(text: string): Role | null {
  const clean = letters(text);
  const phrase = PHRASES.find(([pattern]) => pattern.test(clean));
  if (phrase) return phrase[1];
  const words = clean.split(' ');
  const find = (alike: (a: string, b: string) => boolean) =>
    WORDS.find(([, list]) => list.split(' ').some((known) => words.some((word) => alike(word, known))))?.[0];
  // Exact words first, because "service charge" is only one letter away from "change".
  return find((a, b) => a === b) ?? find(almostSame) ?? null;
}

/** How strongly a total line claims to be the final one. */
export function totalStrength(text: string): number {
  const clean = letters(text);
  if (/grand|due|bayar|payable/.test(clean)) return 3;
  return /total/.test(clean) ? 2 : 1;
}

const CODES = /\b(IDR|USD|EUR|GBP|INR|SGD|MYR|AUD|CAD|JPY)\b/;
/** Only marks that belong to one currency. Rp, PPN and PB1 are Indonesian; tunai and kembali are Malay as well. */
const SIGNS: [RegExp, string][] = [
  [/\brp(?=[\s.\d]|$)|\bpb1\b|\bppn\b/im, 'IDR'],
  [/\bRM\s?\d/, 'MYR'],
  [/S\$/, 'SGD'],
  [/\bA\$/, 'AUD'],
  [/\bC\$/, 'CAD'],
  [/€/, 'EUR'],
  [/£/, 'GBP'],
  [/₹/, 'INR'],
];

/** The currency the document shows. A dollar sign alone is read as US dollars, but marked as unsure. */
export function currencyOf(text: string): { code: string; unsure: boolean } {
  if (/\bUS\$/.test(text)) return { code: 'USD', unsure: false };
  const code = CODES.exec(text)?.[1] ?? SIGNS.find(([sign]) => sign.test(text))?.[1];
  if (code) return { code, unsure: false };
  return text.includes('$') ? { code: 'USD', unsure: true } : { code: '', unsure: false };
}
