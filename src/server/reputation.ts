import { parse } from "tldts";
import { analyzeUrl, normalizeUrl } from "../engine/url";
import type { Finding } from "../engine";
import { followRedirects, type Hop } from "./safe-fetch";

const timeout = () => AbortSignal.timeout(6000);

/** Public registration data (RDAP). No key needed. */
async function domainAge(domain: string): Promise<number | null> {
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { signal: timeout(), headers: { accept: "application/rdap+json" } });
    if (!res.ok) return null;
    const data = (await res.json()) as { events?: { eventAction: string; eventDate: string }[] };
    const t = Date.parse(data.events?.find((e) => e.eventAction === "registration")?.eventDate ?? "");
    return Number.isNaN(t) ? null : Math.floor((Date.now() - t) / 86_400_000);
  } catch { return null; }
}

async function safeBrowsing(urls: string[]): Promise<{ checked: boolean; threats: string[] }> {
  const key = process.env.GOOGLE_SAFE_BROWSING_KEY;
  if (!key) return { checked: false, threats: [] };
  try {
    const res = await fetch("https://safebrowsing.googleapis.com/v4/threatMatches:find", {
      method: "POST", signal: timeout(), headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ client: { clientId: "secondlook", clientVersion: "1.0" }, threatInfo: { threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"], platformTypes: ["ANY_PLATFORM"], threatEntryTypes: ["URL"], threatEntries: urls.map((url) => ({ url })) } }),
    });
    if (!res.ok) return { checked: false, threats: [] };
    const data = (await res.json()) as { matches?: { threatType: string }[] };
    return { checked: true, threats: [...new Set((data.matches ?? []).map((m) => m.threatType))] };
  } catch { return { checked: false, threats: [] }; }
}

export interface LinkReport { hops: Hop[]; finalUrl: string; findings: Finding[]; notes: string[] }

export async function inspectLink(raw: string): Promise<LinkReport> {
  const start = normalizeUrl(raw);
  if (!start || !/^https?:$/.test(start.protocol)) throw new Error("Enter a web link");
  const { hops, error } = await followRedirects(start.href);
  const finalUrl = hops.at(-1)?.location ?? hops.at(-1)?.url ?? start.href;
  const domain = parse(finalUrl).domain;
  const [age, sb] = await Promise.all([domain ? domainAge(domain) : null, safeBrowsing([...new Set([start.href, ...hops.map((h) => h.url), finalUrl])])]);
  const findings: Finding[] = [];
  const notes: string[] = [];
  if (parse(start.href).domain !== domain) {
    findings.push({ id: "online.redirect", severity: "low", title: "The link forwards to another site", detail: `It ends at ${domain}.`, evidence: finalUrl });
    findings.push(...analyzeUrl(finalUrl).findings.map((f) => ({ ...f, id: "final." + f.id, title: `Destination: ${f.title}` })));
  }
  if (age !== null && age <= 30) findings.push({ id: "online.age", severity: "high", title: `The website is only ${age} days old`, detail: "Most scam sites are used within days of being registered. Established companies have had their domain for years.", evidence: domain ?? undefined, scamType: "phishing-link" });
  else if (age !== null && age <= 180) findings.push({ id: "online.age", severity: "medium", title: `The website is about ${Math.round(age / 30)} months old`, detail: "Newer than you would expect from an established company.", evidence: domain ?? undefined });
  else if (age !== null) notes.push(`${domain} was registered ${age >= 730 ? Math.floor(age / 365) + " years" : Math.round(age / 30) + " months"} ago.`);
  else notes.push("Registration date not available for this domain.");
  if (sb.threats.length) findings.push({ id: "online.safe-browsing", severity: "critical", title: "On Google's list of dangerous sites", detail: `Google Safe Browsing reports: ${sb.threats.join(", ").toLowerCase().replace(/_/g, " ")}.`, evidence: finalUrl, scamType: "phishing-link" });
  else if (sb.checked) notes.push("Not on Google's list of dangerous sites right now. New scam sites take time to be listed.");
  if (error) notes.push(`Couldn't follow the link to the end: ${error}.`);
  return { hops, finalUrl, findings, notes };
}
