import { scan } from "@/engine";
import { aiProvider, explain } from "@/server/ai";
import { json, limited, readJson } from "@/server/http";
const LANGUAGES = new Set(["English", "Hindi", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Kannada", "Malayalam", "Punjabi", "Urdu", "Spanish", "French", "Portuguese", "Arabic", "Indonesian"]);
export async function POST(req: Request) {
  if (!aiProvider()) return json({ error: "AI explanations are switched off. Add an API key on the server to use them." }, 501);
  if (limited(req, "ai", 6)) return json({ error: "Too many requests. Try again in a minute." }, 429);
  const body = await readJson(req);
  if (typeof body?.text !== "string" || !body.text.trim()) return json({ error: "There is no message to explain" }, 400);
  const language = LANGUAGES.has(body.language as string) ? (body.language as string) : "English";
  try { return json({ text: await explain(body.text, scan(body.text), language) }); } catch (e) { console.error(e); return json({ error: "The AI service didn't answer. The checks above still apply." }, 502); }
}
