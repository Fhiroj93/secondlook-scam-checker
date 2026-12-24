import { analyzeEmail, looksLikeEmail, parseEmail } from "./email";
import { analyzeUpi, parseUpi } from "./payment";
import { analyzePhone, looksLikePhone, normalizePhone } from "./phone";
import { TEXT_RULES } from "./rules";
import type { Finding, Indicators, InputKind, Level, ScamType, ScanResult, Severity } from "./types";
import { analyzeUrl, normalizeUrl } from "./url";

export * from "./types";
export { redact } from "./redact";
export { signature, similarity, bandKeys } from "./similarity";
export { normalizePhone } from "./phone";
export { SHORTENERS } from "./url";

const WEIGHT: Record<Severity, number> = { info: 0.04, low: 0.13, medium: 0.32, high: 0.55, critical: 0.75 };
const EMAIL_RE = /(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63})+/g;
/** Scam text is short. Capping what the patterns see keeps scanning fast on hostile input. */
const TEXT_LIMIT = 12_000;
const ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];
const URL_RE = /\b(?:https?:\/\/|hxxps?:\/\/|www\.)[^\s<>"']+|\b(?:[a-z0-9-]{1,63}\.){1,6}(?:com|in|org|net|info|top|xyz|online|site|shop|live|club|icu|app|link|click|io|co|me|ly|gd|vip|cc|buzz|cfd|sbs|win|loan|work|store|tech|biz|us|uk)(?:\/[^\s<>"']*)?(?![\w@.-])/gi;

export function extractIndicators(input: string): Indicators {
  const text = input.slice(0, TEXT_LIMIT);
  const uniq = (a: string[]) => [...new Set(a)];
  const emails = uniq(text.match(EMAIL_RE) ?? []);
  const withoutEmails = text.replace(EMAIL_RE, " ");
  const urls = uniq((withoutEmails.match(URL_RE) ?? []).map((u) => u.replace(/[)\].,;!?'"»]+$/, ""))).slice(0, 25);
  const upiIds = uniq(withoutEmails.match(/(?<![\w.-])[\w.-]{2,64}@[a-z]{2,32}\b/gi) ?? []).map((s) => s.toLowerCase());
  const phones = uniq((withoutEmails.replace(URL_RE, " ").match(/(?<![\w₹$£€.,]|\d[ -])(?:\+|00)?\d[\d\s()-]{8,15}\d(?![\w,]|[ -]\d)/g) ?? [])
    .filter((p) => { const d = p.replace(/\D/g, ""); return d.length >= 10 && d.length <= 13; })
    .map((p) => normalizePhone(p)).filter((p): p is string => !!p));
  const domains = uniq(urls.map((u) => analyzeUrl(u).domain).filter(Boolean));
  return { urls, domains, phones, upiIds, emails };
}

export function detectKind(input: string): InputKind {
  const s = input.trim();
  if (/^upi:\/\//i.test(s)) return "payment";
  if (looksLikePhone(s)) return "phone";
  if (looksLikeEmail(s)) return "email";
  if (!/\s/.test(s) && (/^[a-z][a-z0-9+.-]*:\S/i.test(s) || /^[^\s@]+\.[a-z]{2,}(?:[/:?#]\S*)?$/i.test(s)) && normalizeUrl(s)) return "url";
  return "message";
}

function matchRules(text: string): Finding[] {
  const flat = text.slice(0, TEXT_LIMIT).replace(/\s+/g, " ");
  const out: Finding[] = [];
  for (const r of TEXT_RULES) {
    if (r.unless?.some((p) => p.test(flat))) continue;
    let evidence: string | undefined;
    for (const p of r.any) { const m = p.exec(flat); if (m) { evidence = m[0].trim(); break; } }
    if (evidence === undefined) continue;
    if (r.also && !r.also.some((p) => p.test(flat))) continue;
    out.push({ id: r.id, severity: r.severity, title: r.title, detail: r.detail, scamType: r.scamType, evidence });
  }
  return out;
}

function assess(findings: Finding[]): { level: Level; strength: number; scamType?: ScamType } {
  const strength = 1 - findings.reduce((p, f) => p * (1 - WEIGHT[f.severity]), 1);
  const critical = findings.some((f) => f.severity === "critical");
  const level: Level = critical || strength >= 0.6 ? "high" : strength >= 0.25 ? "caution" : "none-found";
  const votes = new Map<ScamType, number>();
  for (const f of findings) if (f.scamType) votes.set(f.scamType, (votes.get(f.scamType) ?? 0) + WEIGHT[f.severity]);
  const scamType = level === "none-found" ? undefined : [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
  return { level, strength, scamType };
}

const STEPS: Partial<Record<ScamType, string[]>> = {
  prize: ["Don't pay any fee. A real prize is never released by payment."],
  job: ["Look up the company's careers page yourself and ask them if the vacancy exists.", "Never deposit money to unlock earnings."],
  "bank-kyc": ["Open your bank's app, or call the number printed on your card, and ask if there is a problem."],
  investment: ["Check that the adviser is registered with your financial regulator (in India, SEBI).", "If you already invested, try to withdraw everything now and add nothing more."],
  support: ["Uninstall any remote-access app you were asked to install."],
  parcel: ["Check the tracking number on the courier's own website."],
  arrest: ["End the call. No officer can arrest you by phone or video.", "Tell a family member right away."],
  utility: ["Check your bill in the provider's app or on your last paper bill."],
  family: ["Call the person on their old number, or ask something only they would know."],
  otp: ["Don't share the code. If you already did, call your bank and change your password now."],
  payment: ["Remember: receiving money never needs a PIN or a scan."],
  "phishing-link": ["Don't open the link. Type the real website address yourself."],
  malware: ["Don't install it. If you did, switch on flight mode and call your bank from another phone."],
  blackmail: ["Don't pay or reply. Save screenshots, block the sender and report it."],
  "email-spoof": ["Don't reply or open attachments. Contact the company through its website."],
};

export interface ScanOptions { kind?: InputKind; homeCountry?: string; extra?: Finding[] }

export function scan(input: string, opts: ScanOptions = {}): ScanResult {
  const text = input.slice(0, 200_000).trim();
  const kind = opts.kind ?? detectKind(text);
  let findings: Finding[] = [];
  let body = text;

  if (kind === "phone") findings = analyzePhone(text, opts.homeCountry);
  else if (kind === "url") findings = analyzeUrl(text).findings;
  else if (kind === "payment") { const u = parseUpi(text); if (u) findings = analyzeUpi(u); }
  else {
    if (kind === "email") {
      const mail = parseEmail(text);
      findings.push(...analyzeEmail(mail));
      body = `${mail.headers.subject?.[0] ?? ""}\n${mail.body}\n${mail.links.map((l) => l.href).join("\n")}`;
    }
    findings.push(...matchRules(body));
    for (const u of extractIndicators(body).urls) findings.push(...analyzeUrl(u).findings);
    for (const m of body.match(/upi:\/\/\S+/gi) ?? []) { const u = parseUpi(m); if (u) findings.push(...analyzeUpi(u)); }
  }
  if (opts.extra) findings.push(...opts.extra);

  const seen = new Set<string>();
  findings = findings.filter((f) => !seen.has(f.id) && seen.add(f.id)).sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
  const a = assess(findings);
  const nextSteps = a.level === "none-found"
    ? ["We found none of the warning signs we know. That is not proof it's genuine.", "If money, codes or personal details are involved, confirm through a number or website you already trust."]
    : [...(a.scamType ? STEPS[a.scamType] ?? [] : []), "Don't click, pay or reply until you have confirmed it another way.", "Ask someone you trust what they think."];
  return { ...a, findings, indicators: kind === "phone" ? { urls: [], domains: [], phones: [normalizePhone(text, opts.homeCountry)].filter((p): p is string => !!p), upiIds: [], emails: [] } : kind === "payment" ? { urls: [], domains: [], phones: [], upiIds: [parseUpi(text)?.payee.toLowerCase()].filter((p): p is string => !!p), emails: [] } : extractIndicators(body), nextSteps, kind };
}
