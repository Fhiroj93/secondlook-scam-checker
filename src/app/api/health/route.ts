import { json } from "@/server/http";
import { reportsOn, store } from "@/server/store";
export const dynamic = "force-dynamic";
export async function GET() {
  try { if (reportsOn()) await store().list(1, 1); return json({ ok: true }); } catch { return json({ ok: false }, 503); }
}
