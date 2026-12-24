/**
 * Near-duplicate detection. Scammers reuse one script with a new link, amount or
 * name, so variable parts are replaced before comparing. Signatures are one-way:
 * a community lookup can send only the signature, never the message.
 */
const HASHES = 64;
const BANDS = 16;

function fnv(s: string, seed: number): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b); h ^= h >>> 15;
  return h >>> 0;
}

export function canonical(text: string): string {
  return text.toLowerCase().normalize("NFKC")
    .replace(/https?:\/\/\S+|www\.\S+/g, " urlx ").replace(/[\w.-]+@[\w.-]+/g, " idx ")
    .replace(/[₹$£€]?\s?\d[\d,.]*/g, " numx ").replace(/[^\p{L}\p{M}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

export function signature(text: string): number[] {
  const words = canonical(text).split(" ").filter(Boolean);
  if (words.length < 4) return [];
  const shingles = new Set<string>();
  for (let i = 0; i <= words.length - 2; i++) shingles.add(words.slice(i, i + 2).join(" "));
  const sig = Array(HASHES).fill(0xffffffff);
  for (const s of shingles) {
    const a = fnv(s, 1), b = fnv(s, 7919) | 1;
    for (let i = 0; i < HASHES; i++) { const h = (a + Math.imul(i, b)) >>> 0; if (h < sig[i]) sig[i] = h; }
  }
  return sig;
}

export const similarity = (a: number[], b: number[]) =>
  a.length && a.length === b.length ? a.filter((v, i) => v === b[i]).length / a.length : 0;

/** Buckets for fast lookup: near-duplicates share at least one with high probability. */
export function bandKeys(sig: number[]): string[] {
  if (!sig.length) return [];
  const r = HASHES / BANDS;
  return Array.from({ length: BANDS }, (_, b) => `b${b}:${fnv(sig.slice(b * r, (b + 1) * r).join(","), b).toString(36)}`);
}
