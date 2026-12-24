import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 128], ["::1", 128], ["64:ff9b::", 96], ["100::", 64], ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) blocked.addSubnet(net, bits, "ipv6");

export function isPublicAddress(ip: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (mapped) return isPublicAddress(mapped);
  if (/^::ffff:/i.test(ip)) return false;
  const v = isIP(ip);
  return v !== 0 && !blocked.check(ip, v === 4 ? "ipv4" : "ipv6");
}

/** Validates the address actually used for the connection, so DNS cannot change between check and use. */
const guardedLookup: LookupFunction = (host, opts, cb) => {
  dnsLookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err, "", 4);
    const bad = list.find((a) => !isPublicAddress(a.address));
    if (bad || !list.length) return cb(Object.assign(new Error("Address is not public"), { code: "EBLOCKED" }), "", 4);
    if ((opts as { all?: boolean }).all) (cb as unknown as (e: null, l: typeof list) => void)(null, list);
    else cb(null, list[0].address, list[0].family);
  });
};

export interface Hop { url: string; status: number; location?: string }

/** Requests headers only. The page body is never downloaded or run. */
export function headOnly(target: string, timeoutMs = 6000, allowPrivate = false): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const url = new URL(target);
    if (!/^https?:$/.test(url.protocol)) return reject(new Error("Only web links can be checked"));
    const literal = url.hostname.replace(/^\[|\]$/g, "");
    if (!allowPrivate && isIP(literal) && !isPublicAddress(literal)) return reject(new Error("Address is not public"));
    const req = (url.protocol === "https:" ? https : http).request(url, {
      method: "GET", lookup: allowPrivate ? undefined : guardedLookup, timeout: timeoutMs, agent: false,
      headers: { "user-agent": "Mozilla/5.0 (compatible; LinkCheck/1.0)", accept: "text/html,*/*;q=0.5" },
    }, (res) => {
      const loc = res.headers.location;
      resolve({ url: url.href, status: res.statusCode ?? 0, location: loc ? new URL(loc, url).href : undefined });
      res.destroy();
    });
    const timer = setTimeout(() => req.destroy(new Error("The site took too long to answer")), timeoutMs);
    req.on("close", () => clearTimeout(timer));
    req.on("timeout", () => req.destroy(new Error("The site took too long to answer")));
    req.on("error", reject);
    req.end();
  });
}

export async function followRedirects(start: string, max = 6, allowPrivate = false): Promise<{ hops: Hop[]; error?: string }> {
  const hops: Hop[] = [];
  let next: string | undefined = start;
  while (next && hops.length < max) {
    try {
      const hop: Hop = await headOnly(next, 6000, allowPrivate);
      hops.push(hop);
      next = hop.status >= 300 && hop.status < 400 ? hop.location : undefined;
    } catch (e) {
      return { hops, error: (e as Error).message };
    }
  }
  return { hops, error: next ? "Too many redirects" : undefined };
}
