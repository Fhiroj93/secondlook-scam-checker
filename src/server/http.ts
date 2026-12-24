import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export function clientIp(req: Request): string {
  // Only trust the proxy header when told to. Otherwise anyone could forge it.
  if (process.env.TRUST_PROXY === "true" || process.env.VERCEL) return req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
  return "local";
}

const salt = process.env.REPORTER_SALT || randomBytes(16).toString("hex");
/** Lets us count distinct reporters without keeping anyone's IP address. */
export const reporterId = (req: Request) => createHash("sha256").update(salt + clientIp(req) + (req.headers.get("user-agent") ?? "")).digest("hex").slice(0, 24);

const buckets = new Map<string, { n: number; until: number }>();
export function limited(req: Request, name: string, max: number, windowMs = 60_000): boolean {
  const now = Date.now();
  if (buckets.size > 10_000) for (const [k, b] of buckets) if (b.until < now) buckets.delete(k);
  const key = `${name}:${clientIp(req)}`;
  const b = buckets.get(key);
  if (!b || b.until < now) { buckets.set(key, { n: 1, until: now + windowMs }); return false; }
  return ++b.n > max;
}

export function isAdmin(req: Request): boolean {
  const want = process.env.ADMIN_TOKEN;
  const got = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!want || want.length < 16) return false;
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(want), h(got));
}

export async function readJson(req: Request, maxBytes = 200_000): Promise<Record<string, unknown> | null> {
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try { const v = JSON.parse(text); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; }
}
