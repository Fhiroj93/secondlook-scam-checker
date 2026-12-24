import { bandKeys, redact, scan, signature, similarity, type Indicators, type ScamType } from "../engine";
import type { Campaign, Store } from "./store";

const SAME_SCRIPT = 0.45;
/** Big platforms appear in honest and dishonest messages alike, so sharing one proves nothing. */
const SHARED = /^d:(?:google\.com|gmail\.com|t\.me|telegram\.org|wa\.me|whatsapp\.com|bit\.ly|tinyurl\.com|youtube\.com|facebook\.com|instagram\.com|amazon\.\w+|apple\.com|microsoft\.com|linkedin\.com)$/;

export const minReports = () => Math.max(1, Number(process.env.MIN_REPORTS_TO_PUBLISH) || 3);

export function indicatorKeys(i: Partial<Indicators>): string[] {
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length < 120).slice(0, 20) : []);
  return [...list(i.domains).map((d) => "d:" + d.toLowerCase()), ...list(i.phones).map((p) => "p:" + p), ...list(i.upiIds).map((u) => "u:" + u.toLowerCase())].filter((k) => !SHARED.test(k));
}

export async function findMatches(s: Store, sig: number[], indicators: string[]) {
  const found = await s.findByKeys([...bandKeys(sig), ...indicators]);
  return found
    .map((c) => ({ campaign: c, score: similarity(sig, c.signature), shared: indicators.filter((k) => c.indicators.includes(k)) }))
    .filter((m) => m.shared.length || m.score >= SAME_SCRIPT)
    .sort((a, b) => b.shared.length - a.shared.length || b.score - a.score);
}

export async function submitReport(s: Store, text: string, reporter: string, scamType?: ScamType): Promise<{ campaign: Campaign; counted: boolean }> {
  // Redact first, so a card or ID number can never be stored as an "indicator".
  const clean = redact(text, { keepIndicators: true }).slice(0, 2000);
  const r = scan(clean);
  const sig = signature(clean);
  const indicators = indicatorKeys(r.indicators);
  const keys = [...bandKeys(sig), ...indicators];
  const [best] = await findMatches(s, sig, indicators);
  if (best) {
    const counted = await s.addReport(best.campaign.id, reporter, keys, indicators);
    return { campaign: { ...best.campaign, reports: best.campaign.reports + (counted ? 1 : 0) }, counted };
  }
  return { campaign: await s.create({ scamType: scamType ?? r.scamType ?? "other", sample: clean, signature: sig, indicators, keys }, reporter), counted: true };
}

/** What visitors see. Links are made unclickable and phone numbers are partly hidden. */
export function publicView(c: Campaign) {
  const mask = (p: string) => p.slice(0, -7) + "•••••" + p.slice(-2);
  const sample = redact(c.sample).replace(/https?:\/\//gi, "hxxps://").replace(/\.(?=[a-z]{2,}(?:[/\s]|$))/gi, "[.]");
  return {
    id: c.id, scamType: c.scamType, reports: c.reports, firstSeen: c.firstSeen, lastSeen: c.lastSeen, sample: sample.slice(0, 600),
    indicators: c.indicators.slice(0, 8).map((k) => (k.startsWith("p:") ? mask(k.slice(2)) : k.slice(2).replace(/\./g, "[.]"))),
  };
}
