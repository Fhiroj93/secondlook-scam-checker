import type { Finding } from "./types";

export interface UpiRequest { payee: string; name?: string; amount?: string; note?: string; mode?: string }

export function parseUpi(raw: string): UpiRequest | null {
  const m = /^upi:\/\/(pay|mandate|collect)\/?\?(.*)$/i.exec(raw.trim());
  if (!m) return null;
  const q = new URLSearchParams(m[2]);
  const payee = q.get("pa");
  if (!payee) return null;
  return { payee, name: q.get("pn") ?? undefined, amount: q.get("am") ?? undefined, note: q.get("tn") ?? undefined, mode: m[1].toLowerCase() };
}

const TRUST_WORDS = /\b(refund|cashback|reward|prize|receive|credit|lottery|kyc|verification|customer ?care|support|helpdesk|rbi|income ?tax|police|customs|govt|government)\b/i;

export function analyzeUpi(u: UpiRequest): Finding[] {
  const f: Finding[] = [{
    id: "pay.direction", severity: "medium", scamType: "payment",
    title: "This code takes money from you",
    detail: `Scanning it pays ${u.amount ? "₹" + u.amount : "an amount you enter"} to ${u.payee}${u.name ? ` (shown as "${u.name}")` : ""}. If someone told you it would send you money, it is a scam.`,
    evidence: u.payee,
  }];
  if (u.mode === "mandate") f.push({ id: "pay.mandate", severity: "high", scamType: "payment", title: "Sets up automatic payments", detail: "Approving this lets the payee take money again later without asking each time.", evidence: "upi://mandate" });
  const claim = [u.name, u.note, u.payee.split("@")[0]].find((s) => s && TRUST_WORDS.test(s.replace(/[._-]/g, " ")));
  if (claim) f.push({ id: "pay.bait-name", severity: "critical", scamType: "payment", title: "The payee name is bait", detail: "The name or note mentions refunds, rewards or an authority, yet this is an ordinary outgoing payment. Anyone can choose that text.", evidence: claim });
  return f;
}
