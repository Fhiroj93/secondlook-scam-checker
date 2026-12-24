import { json, limited, readJson } from "@/server/http";
import { inspectLink } from "@/server/reputation";
export async function POST(req: Request) {
  if (limited(req, "link", 20)) return json({ error: "Too many checks. Try again in a minute." }, 429);
  const body = await readJson(req, 10_000);
  if (typeof body?.url !== "string" || body.url.length > 4000) return json({ error: "Enter a web link" }, 400);
  try { return json(await inspectLink(body.url)); } catch (e) { return json({ error: (e as Error).message }, 400); }
}
