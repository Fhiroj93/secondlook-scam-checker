import { minReports, publicView, submitReport } from "@/server/community";
import { isAdmin, json, limited, readJson, reporterId } from "@/server/http";
import { reportsOn, store } from "@/server/store";
export const dynamic = "force-dynamic";

const off = () => json({ error: "Community reports aren't switched on here" }, 503);

export async function GET(req: Request) {
  if (!reportsOn()) return json({ campaigns: [] });
  if (new URL(req.url).searchParams.get("pending")) {
    if (!isAdmin(req)) return json({ error: "Not allowed" }, 401);
    return json({ campaigns: await store().listPending(minReports(), 100) });
  }
  return json({ campaigns: (await store().list(minReports(), 60)).map(publicView) });
}
export async function POST(req: Request) {
  if (!reportsOn()) return off();
  if (limited(req, "report", 5)) return json({ error: "Too many reports. Try again in a minute." }, 429);
  const body = await readJson(req, 50_000);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (text.length < 10) return json({ error: "The report is too short to be useful" }, 400);
  const { campaign, counted } = await submitReport(store(), text, reporterId(req));
  return json({ counted, reports: campaign.reports, published: campaign.approved || campaign.reports >= minReports() }, 201);
}
export async function PATCH(req: Request) {
  if (!reportsOn()) return off();
  if (!isAdmin(req)) return json({ error: "Not allowed" }, 401);
  const body = await readJson(req);
  if (typeof body?.id !== "string") return json({ error: "Missing id" }, 400);
  await store().approve(body.id);
  return json({ ok: true });
}
export async function DELETE(req: Request) {
  if (!reportsOn()) return off();
  if (!isAdmin(req)) return json({ error: "Not allowed" }, 401);
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return json({ error: "Missing id" }, 400);
  await store().remove(id);
  return json({ ok: true });
}
