import { aiProvider } from "@/server/ai";
import { json } from "@/server/http";
export const dynamic = "force-dynamic";
export function GET() { return json({ ai: aiProvider() !== null, safeBrowsing: !!process.env.GOOGLE_SAFE_BROWSING_KEY }); }
