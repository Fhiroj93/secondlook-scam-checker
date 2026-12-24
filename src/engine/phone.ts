import type { Finding } from "./types";

const PREMIUM = /^\+(?:44(?:9|70|871|872|873)|1900|1976|91(?:1860|1900))/;
/** Country codes that show up repeatedly in one-ring and WhatsApp job scams. A weak signal. */
const WATCHED: Record<string, string> = { "+92": "Pakistan", "+84": "Vietnam", "+62": "Indonesia", "+251": "Ethiopia", "+254": "Kenya", "+60": "Malaysia", "+216": "Tunisia", "+232": "Sierra Leone", "+222": "Mauritania", "+234": "Nigeria", "+855": "Cambodia", "+95": "Myanmar" };

export function normalizePhone(raw: string, defaultCountry = "91"): string | null {
  let s = raw.replace(/[^\d+]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (!s.startsWith("+")) {
    s = s.replace(/^0+/, "");
    if (defaultCountry === "91" && s.length === 12 && s.startsWith("91")) s = "+" + s;
    else s = "+" + defaultCountry + s;
  }
  return /^\+\d{8,15}$/.test(s) ? s : null;
}

export function looksLikePhone(raw: string): boolean {
  const s = raw.trim();
  return /^[+\d][\d\s().-]{7,20}$/.test(s) && s.replace(/\D/g, "").length >= 8 && !/^\d+\.\d+\.\d+\.\d+$/.test(s);
}

export function analyzePhone(raw: string, home = "91"): Finding[] {
  const f: Finding[] = [];
  const n = normalizePhone(raw, home);
  if (!n) return [{ id: "phone.invalid", severity: "low", title: "Not a complete phone number", detail: "Check that you copied all of it, including the country code.", evidence: raw }];
  if (PREMIUM.test(n)) f.push({ id: "phone.premium", severity: "high", title: "Expensive number to call", detail: "Calling back can cost a lot. Look up the company's normal number instead.", evidence: n });
  const watched = Object.entries(WATCHED).find(([cc]) => n.startsWith(cc) && !cc.endsWith(home));
  if (watched) f.push({ id: "phone.abroad", severity: "low", title: `Number from ${watched[1]}`, detail: "Unexpected calls and job offers from abroad are a common scam opening. If you know someone there, ignore this.", evidence: n });
  if (n.startsWith("+91") && !/^\+91(?:[6-9]\d{9}|[1-5]\d{9}|1[48]00\d{6,7}|1600\d{6})$/.test(n)) f.push({ id: "phone.format", severity: "medium", title: "Not a valid Indian number format", detail: "Indian mobile numbers have ten digits starting with 6, 7, 8 or 9. The caller ID may be faked.", evidence: n });
  if (/^\+91140/.test(n)) f.push({ id: "phone.telemarketing", severity: "info", title: "Registered telemarketing number", detail: "Numbers starting with 140 are used for promotional calls in India.", evidence: n });
  return f;
}
