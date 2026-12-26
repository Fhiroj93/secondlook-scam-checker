import { findMatches, indicatorKeys, minReports, publicView } from "@/server/community";
import { json, limited, readJson } from "@/server/http";
import { reportsOn, store } from "@/server/store";
/** Receives a one-way signature and indicators, never the message itself. */
export async function POST(req: Request) {
  if (limited(req, "lookup", 60)) return json({ error: "Too many checks. Try again in a minute." }, 429);
  if (!reportsOn()) return json({ matches: [] });
  const body = await readJson(req, 20_000);
  const sig = Array.isArray(body?.signature) && body.signature.length <= 64 && body.signature.every((n) => Number.isInteger(n)) ? (body.signature as number[]) : [];
  const matches = await findMatches(store(), sig, indicatorKeys((body?.indicators ?? {}) as object));
  return json({ matches: matches.filter((m) => m.campaign.approved || m.campaign.reports >= minReports()).slice(0, 3).map((m) => ({ ...publicView(m.campaign), sharedIndicator: m.shared.length > 0 })) });
}
