import { parse } from "tldts";
import { BRANDS } from "./brands";
import type { Finding } from "./types";

export const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "rb.gy", "ow.ly", "shorturl.at", "rebrand.ly", "tiny.cc",
  "s.id", "t.ly", "bitly.ws", "v.gd", "shorte.st", "adf.ly", "buff.ly", "surl.li", "urlz.fr", "qrco.de", "clck.ru", "n9.cl",
]);

/** Low-cost or lightly policed endings that appear often in public phishing feeds. A weak signal alone. */
const RISKY_TLDS = new Set([
  "top", "xyz", "icu", "buzz", "cfd", "sbs", "cyou", "click", "rest", "monster", "tk", "ml", "ga", "cf", "gq",
  "live", "vip", "work", "loan", "win", "bond", "lol", "quest", "cam", "zip", "mov", "shop", "online", "site", "fun",
]);

const FREE_HOSTS = [
  "weebly.com", "wixsite.com", "000webhostapp.com", "blogspot.com", "github.io", "netlify.app", "vercel.app",
  "pages.dev", "workers.dev", "web.app", "firebaseapp.com", "glitch.me", "ngrok-free.app", "ngrok.io", "replit.app",
  "godaddysites.com", "square.site", "webflow.io", "duckdns.org",
];

const CREDENTIAL_WORDS = /\b(login|signin|sign-in|verify|verification|kyc|update|secure|account|wallet|unlock|suspend(?:ed)?|confirm|password|netbanking|reward|claim|refund|bonus|gift)\b/i;

const CONFUSABLES: Record<string, string> = {
  "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s",
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i", "ѕ": "s", "ԁ": "d", "ɡ": "g", "ո": "n",
  "ı": "i", "ɑ": "a", "ο": "o", "α": "a", "ν": "v", "κ": "k", "ρ": "p", "τ": "t", "һ": "h", "ӏ": "l", "ḷ": "l", "ạ": "a", "ọ": "o",
};

/** Reduce look-alike characters to a common form so "paypaI" and "pаypal" compare equal to "paypal". */
export function skeleton(s: string): string {
  let out = "";
  for (const ch of s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")) out += CONFUSABLES[ch] ?? ch;
  return out.replace(/rn/g, "m").replace(/vv/g, "w");
}

export function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

const PUNY_BASE = 36;
/** RFC 3492 decoder, so internationalised names can be shown the way a victim would see them. */
export function decodePunycode(label: string): string {
  if (!label.startsWith("xn--")) return label;
  const input = label.slice(4);
  const at = input.lastIndexOf("-");
  const out = at > 0 ? [...input.slice(0, at)] : [];
  let n = 128, i = 0, bias = 72;
  for (let pos = at > 0 ? at + 1 : 0; pos < input.length; ) {
    const old = i;
    for (let w = 1, k = PUNY_BASE; ; k += PUNY_BASE) {
      const c = input.charCodeAt(pos++);
      const digit = c >= 48 && c <= 57 ? c - 22 : c >= 97 && c <= 122 ? c - 97 : NaN;
      if (Number.isNaN(digit)) return label;
      i += digit * w;
      const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
      if (digit < t) break;
      w *= PUNY_BASE - t;
    }
    const len = out.length + 1;
    let delta = old === 0 ? Math.floor((i - old) / 700) : (i - old) >> 1;
    delta += Math.floor(delta / len);
    let k = 0;
    while (delta > 455) { delta = Math.floor(delta / 35); k += PUNY_BASE; }
    bias = k + Math.floor((36 * delta) / (delta + 38));
    n += Math.floor(i / len);
    i %= len;
    if (n > 0x10ffff) return label;
    out.splice(i++, 0, String.fromCodePoint(n));
  }
  return out.join("");
}

export function normalizeUrl(raw: string): URL | null {
  let s = raw.trim().replace(/^hxxp/i, "http").replace(/\[\.\]/g, ".").replace(/[)\].,;!?'"»]+$/, "");
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[\w.-]+:\d+/.test(s)) s = "http://" + s;
  try { return new URL(s); } catch { return null; }
}

function brandDomain(domain: string) {
  return BRANDS.find((b) => b.domains.some((d) => domain === d || domain.endsWith("." + d)));
}

export function analyzeUrl(raw: string): { findings: Finding[]; url: URL | null; domain: string } {
  const f: Finding[] = [];
  const url = normalizeUrl(raw);
  if (!url) return { findings: f, url, domain: "" };

  if (/^(javascript|data|vbscript|file):$/.test(url.protocol)) {
    f.push({ id: "url.scheme", severity: "critical", title: "This is not a normal web link", detail: `Links starting with "${url.protocol}" can run code or open hidden content. Real companies don't send them.`, evidence: raw, scamType: "phishing-link" });
    return { findings: f, url, domain: "" };
  }
  if (!/^https?:$/.test(url.protocol)) return { findings: f, url, domain: "" };

  const host = url.hostname.toLowerCase();
  const info = parse(host, { allowPrivateDomains: false });
  const domain = info.domain ?? host;
  const official = brandDomain(domain) ?? brandDomain(host);

  if (url.username) f.push({ id: "url.userinfo", severity: "critical", title: "The real address is hidden after an @ sign", detail: `This link looks like it goes to "${url.username}" but it actually opens ${host}.`, evidence: raw, scamType: "phishing-link" });
  if (info.isIp) f.push({ id: "url.ip", severity: "high", title: "The link uses a number instead of a name", detail: "Banks, shops and government sites use a domain name. A bare IP address hides who runs the site.", evidence: host, scamType: "phishing-link" });

  if (!official && !info.isIp) {
    const free = FREE_HOSTS.find((h) => host === h || host.endsWith("." + h));
    const shown = host.split(".").map(decodePunycode).join(".");
    const ownLabel = free ? host.slice(0, -(free.length + 1)) : (info.domainWithoutSuffix ?? host);
    const sub = free ? "" : (info.subdomain ?? "");
    const parts = `${decodePunycode(ownLabel)}`.split(/[-_.]/).filter(Boolean);
    let hit: { brand: string; real: string; how: "exact" | "lookalike" | "sub" } | undefined;

    for (const b of BRANDS) {
      for (const t of b.tokens) {
        const tok = t.replace(/-$/, "");
        const label = decodePunycode(ownLabel);
        if (sub && sub.split(/[-_.]/).includes(tok)) hit = { brand: b.name, real: b.domains[0], how: "sub" };
        else if (parts.includes(tok) || (tok.length >= 6 && label.includes(tok))) hit = { brand: b.name, real: b.domains[0], how: "exact" };
        else if (parts.some((p) => p !== tok && skeleton(p) === skeleton(tok)) || (tok.length >= 6 && !label.includes(tok) && skeleton(label).includes(skeleton(tok)))) hit = { brand: b.name, real: b.domains[0], how: "lookalike" };
        else if (tok.length >= 6 && parts.some((p) => p.length >= 5 && editDistance(skeleton(p), skeleton(tok)) === 1)) hit = { brand: b.name, real: b.domains[0], how: "lookalike" };
        if (hit) break;
      }
      if (hit) break;
    }
    if (hit) {
      const extra = CREDENTIAL_WORDS.test(host.replace(/[-.]/g, " ") + " " + url.pathname.replace(/[-_/]/g, " "));
      f.push({
        id: `url.brand-${hit.how}`, scamType: "phishing-link",
        severity: hit.how === "exact" && !extra && !free ? "high" : "critical",
        title: hit.how === "lookalike" ? `The address imitates ${hit.brand}` : `Uses the name ${hit.brand}, but isn't their website`,
        detail: `This link opens ${shown}. ${hit.brand} uses ${hit.real}. Type the real address yourself instead of tapping the link.`,
        evidence: shown,
      });
    } else if (shown !== host) {
      f.push({ id: "url.punycode", severity: "medium", title: "The address contains unusual characters", detail: `It displays as "${shown}" but is really ${host}. Look-alike letters from other alphabets are used to copy real sites. Many non-English sites are genuine, so check the name carefully.`, evidence: shown, scamType: "phishing-link" });
    }
    if (free && !hit) f.push({ id: "url.free-host", severity: "low", title: "Hosted on a free website builder", detail: `Anyone can create a page on ${free} in minutes. That is fine for hobby pages, not for banks or official offers.`, evidence: host });
    const tld = info.publicSuffix?.split(".").pop() ?? "";
    if (RISKY_TLDS.has(tld)) f.push({ id: "url.tld", severity: "low", title: `Ends in ".${tld}"`, detail: "This ending is cheap to register and turns up often in scam links. Many honest sites use it too, so treat it as a small hint.", evidence: domain });
    if (sub.split(".").filter(Boolean).length >= 3) f.push({ id: "url.subdomains", severity: "medium", title: "Unusually long address", detail: `Only the last part matters: this link opens ${domain}, whatever comes before it.`, evidence: host });
    if ((ownLabel.match(/-/g)?.length ?? 0) >= 3) f.push({ id: "url.hyphens", severity: "low", title: "Many hyphens in the name", detail: "Strings of words joined by hyphens are often used to build throwaway sites.", evidence: ownLabel });
    if (!hit && CREDENTIAL_WORDS.test(ownLabel.replace(/-/g, " "))) f.push({ id: "url.bait-name", severity: "medium", title: "The site name is built from security words", detail: `Words like "verify", "kyc" or "refund" in a domain name are bait. Real services put them after their own name.`, evidence: domain, scamType: "phishing-link" });
  }

  if (SHORTENERS.has(domain)) f.push({ id: "url.shortener", severity: "low", title: "Shortened link", detail: "You can't see where it leads until you open it. Use the online link check to reveal the destination without visiting it.", evidence: host });
  if (/\.(apk|exe|scr|msi|bat|cmd|vbs|js|jar|iso|dmg|pkg)$/i.test(url.pathname)) f.push({ id: "url.download", severity: "critical", title: "Downloads an app or program", detail: "Apps sent by link can read your SMS codes and take over your phone. Only install from the Play Store or App Store.", evidence: url.pathname.split("/").pop(), scamType: "malware" });
  if (url.protocol === "http:" && /^http:/i.test(raw.trim()) && CREDENTIAL_WORDS.test(url.href)) f.push({ id: "url.http", severity: "medium", title: "No encryption on a sensitive page", detail: "The link asks for account details over an unprotected connection.", evidence: url.origin });
  if (url.port && !["80", "443"].includes(url.port)) f.push({ id: "url.port", severity: "low", title: "Unusual port number", detail: "Public websites rarely include a port in links they send to customers.", evidence: url.host });
  const redirect = [...url.searchParams.values()].find((v) => /^https?:\/\//i.test(v));
  if (redirect) {
    const target = normalizeUrl(redirect)?.hostname;
    if (target && parse(target).domain !== domain) f.push({ id: "url.redirect", severity: "low", title: "Forwards you somewhere else", detail: `The link carries a second address inside it: ${target}.`, evidence: target });
  }
  return { findings: f, url, domain };
}
