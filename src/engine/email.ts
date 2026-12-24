import { parse } from "tldts";
import { BRANDS } from "./brands";
import type { Finding } from "./types";

export interface ParsedEmail { headers: Record<string, string[]>; body: string; links: { text: string; href: string }[] }

const FREE_MAIL = new Set(["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "proton.me", "protonmail.com", "aol.com", "mail.com", "yandex.com", "gmx.com", "icloud.com", "rediffmail.com", "zohomail.in"]);

export function looksLikeEmail(raw: string): boolean {
  const head = raw.slice(0, 6000);
  return /^from:\s*\S+/im.test(head) && /^(subject|to|date|received|return-path|reply-to|message-id):/im.test(head);
}

const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
const utf8 = (b: Uint8Array) => new TextDecoder("utf-8").decode(b);

function decodeWords(s: string): string {
  return s.replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=\s*/gi, (_, _cs, enc, data) => {
    try {
      return enc.toLowerCase() === "b" ? utf8(bytes(atob(data)))
        : utf8(bytes(data.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (_m: string, h: string) => String.fromCharCode(parseInt(h, 16)))));
    } catch { return data; }
  }).trim();
}

function decodeBody(body: string, encoding = ""): string {
  if (/base64/i.test(encoding)) { try { return utf8(bytes(atob(body.replace(/\s/g, "")))); } catch { return body; } }
  if (/quoted-printable/i.test(encoding)) {
    const joined = body.replace(/=\r?\n/g, "");
    if (!/=[0-9a-f]{2}/i.test(joined)) return joined;
    // Encode real unicode first so mixed input survives the byte round trip.
    const raw = joined.replace(/[^\x00-\x7f]/g, (c) => [...new TextEncoder().encode(c)].map((b) => String.fromCharCode(b)).join(""));
    return utf8(bytes(raw.replace(/=([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))));
  }
  return body;
}

function splitPart(raw: string) {
  const m = /\r?\n\r?\n/.exec(raw);
  const head = m ? raw.slice(0, m.index) : raw;
  const headers: Record<string, string[]> = {};
  for (const line of head.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const h = /^([\w-]+):\s*(.*)$/.exec(line);
    if (h) (headers[h[1].toLowerCase()] ??= []).push(decodeWords(h[2]));
  }
  return { headers, body: m ? raw.slice(m.index + m[0].length) : "" };
}

export function stripHtml(html: string): string {
  return html.replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ").trim();
}

export function parseEmail(raw: string): ParsedEmail {
  const root = splitPart(raw.trimStart());
  const links: ParsedEmail["links"] = [];
  const texts: string[] = [];
  const walk = (headers: Record<string, string[]>, body: string, depth: number) => {
    const type = headers["content-type"]?.[0] ?? "text/plain";
    const boundary = /boundary="?([^";]+)"?/i.exec(type)?.[1];
    if (boundary && depth < 6) {
      for (const part of body.split("--" + boundary).slice(1)) {
        if (part.startsWith("--")) break;
        const p = splitPart(part.replace(/^\r?\n/, ""));
        walk(p.headers, p.body, depth + 1);
      }
      return;
    }
    if (/attachment/i.test(headers["content-disposition"]?.[0] ?? "") || !/^text\//i.test(type)) {
      const name = /name="?([^";]+)"?/i.exec((headers["content-disposition"]?.[0] ?? "") + ";" + type)?.[1];
      if (name) (root.headers["x-attachment-name"] ??= []).push(name);
      return;
    }
    const text = decodeBody(body, headers["content-transfer-encoding"]?.[0]);
    if (/html/i.test(type) || /<(html|body|a|table|div)\b/i.test(text)) {
      for (const a of text.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) links.push({ href: a[1].replace(/&amp;/g, "&"), text: stripHtml(a[2]) });
      texts.push(stripHtml(text));
    } else texts.push(text);
  };
  walk(root.headers, root.body, 0);
  return { headers: root.headers, body: [...new Set(texts)].join("\n"), links };
}

const address = (v = "") => (/<([^>]+)>/.exec(v)?.[1] ?? /[\w.+-]+@[\w.-]+/.exec(v)?.[0] ?? "").toLowerCase();
const mailDomain = (v = "") => parse(address(v).split("@")[1] ?? "").domain ?? "";

export function analyzeEmail(mail: ParsedEmail): Finding[] {
  const f: Finding[] = [];
  const get = (k: string) => mail.headers[k]?.[0] ?? "";
  const from = get("from");
  const fromDomain = mailDomain(from);
  const display = from.replace(/<[^>]*>/, "").replace(/"/g, "").trim();

  const claimed = BRANDS.find((b) => {
    const d = display.toLowerCase();
    return d.includes(b.name.toLowerCase()) || b.tokens.some((t) => t.length > 4 && d.replace(/\s/g, "").includes(t));
  });
  if (claimed && fromDomain && !claimed.domains.includes(fromDomain))
    f.push({ id: "email.display-spoof", severity: "critical", scamType: "email-spoof", title: `Says it's from ${claimed.name}, but isn't`, detail: `The sender's real address is ${address(from)}. ${claimed.name} sends from ${claimed.domains[0]}.`, evidence: from });
  else if (/@/.test(display) && address(display) && mailDomain(display) !== fromDomain)
    f.push({ id: "email.display-address", severity: "high", scamType: "email-spoof", title: "Shows one address, sends from another", detail: `The name shows ${address(display)} while the real sender is ${address(from)}.`, evidence: from });

  const replyDomain = mailDomain(get("reply-to"));
  if (replyDomain && fromDomain && replyDomain !== fromDomain)
    f.push({ id: "email.reply-to", severity: FREE_MAIL.has(replyDomain) && !FREE_MAIL.has(fromDomain) ? "high" : "low", scamType: "email-spoof", title: "Replies go to a different address", detail: `Your answer would go to ${address(get("reply-to"))}, not to the sender. Newsletters sometimes do this. Companies replying from free mailboxes do not.`, evidence: get("reply-to") });

  // Only the topmost header was written by your own mail provider. Lower ones may be forged.
  const auth = (mail.headers["authentication-results"]?.[0] ?? "").toLowerCase();
  if (/\bdmarc=fail/.test(auth)) f.push({ id: "email.dmarc", severity: "high", scamType: "email-spoof", title: "Failed the sender identity check", detail: `Your mail provider could not confirm that this came from ${fromDomain || "the stated sender"} (DMARC failed).`, evidence: "dmarc=fail" });
  else if (/\bspf=(fail|softfail)/.test(auth) && !/\bdkim=pass/.test(auth)) f.push({ id: "email.spf", severity: "medium", scamType: "email-spoof", title: "Sent from an unapproved server", detail: "The sending server isn't on the sender's approved list. Forwarded mail can also cause this.", evidence: /spf=\w+/.exec(auth)?.[0] });

  for (const l of mail.links) {
    const shown = /(?:https?:\/\/)?((?:[\w-]+\.)+[a-z]{2,})/i.exec(l.text)?.[1];
    if (!shown) continue;
    const a = parse(shown), b = parse(l.href);
    if (a.isIcann && a.domain && b.domain && a.domain !== b.domain) {
      f.push({ id: "email.link-mismatch", severity: "critical", scamType: "phishing-link", title: "A link lies about where it goes", detail: `The text says ${a.domain} but it opens ${b.domain}.`, evidence: l.href });
      break;
    }
  }
  const risky = mail.headers["x-attachment-name"]?.find((n) => /\.(html?|exe|scr|js|vbs|iso|img|lnk|bat|cmd|jar|apk|docm|xlsm|zip|rar|7z)$/i.test(n));
  if (risky) f.push({ id: "email.attachment", severity: /\.(zip|rar|7z)$/i.test(risky) ? "medium" : "high", scamType: "malware", title: "Risky attachment", detail: "This file type can run code or hide a fake login page. Don't open it unless you asked for it.", evidence: risky });
  return f;
}
