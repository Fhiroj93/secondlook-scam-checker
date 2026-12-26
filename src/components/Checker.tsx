"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { detectKind, redact, scan, signature, SHORTENERS, type Finding, type InputKind, type Level, type ScanResult } from "@/engine";
import { TYPE_NAMES } from "@/content";
import { readImage } from "@/lib/image";
import Sign from "./Sign";

const HEAD: Record<Level, [string, string]> = {
  high: ["Stop. This looks like a scam", "It uses techniques that genuine senders don't."],
  caution: ["Slow down and check first", "Some things here are worth confirming before you act."],
  "none-found": ["No known warning signs", "That doesn't prove it's genuine. New scams appear every day."],
};
const KIND: Record<InputKind, string> = { message: "message", url: "link", email: "email with headers", phone: "phone number", payment: "UPI payment code" };
const EXAMPLES: [string, string][] = [
  ["Prize message", "Congratulations! You won ₹50,000. Pay ₹499 processing fee to claim your prize before midnight. Click here http://claim-prize.top/win"],
  ["Bank link", "https://hdfcbank.com.kyc-update.xyz/login"],
  ["Job offer", "Hi, I am Riya from HR. Part time job: like YouTube videos and earn ₹5000 per day. No experience needed. Contact on Telegram t.me/hr_riya"],
  ["Payment QR", "upi://pay?pa=refund.desk@ybl&pn=Refund%20Department&am=4999"],
];
const LANGS = ["English", "Hindi", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Kannada", "Malayalam", "Punjabi", "Urdu", "Spanish", "French", "Portuguese", "Arabic", "Indonesian"];
interface Match { id: string; reports: number; scamType: string; lastSeen: string; sharedIndicator: boolean }
interface LinkReport { finalUrl: string; findings: Finding[]; notes: string[]; hops: { url: string }[] }

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: "The server didn't answer properly. Try again." }));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data;
}

function Highlighted({ text, findings }: { text: string; findings: Finding[] }) {
  const flat = text.replace(/\s+/g, " ");
  const spans = findings.flatMap((f) => { const at = f.evidence ? flat.toLowerCase().indexOf(f.evidence.toLowerCase()) : -1; return at < 0 || !f.evidence ? [] : [{ at, end: at + f.evidence.length, f }]; }).sort((a, b) => a.at - b.at || b.end - a.end);
  const out: React.ReactNode[] = [];
  let pos = 0;
  for (const s of spans) {
    if (s.end <= pos) continue;
    const from = Math.max(pos, s.at);
    out.push(flat.slice(pos, from), <mark key={from} title={s.f.title}>{flat.slice(from, s.end)}</mark>);
    pos = s.end;
  }
  return <blockquote className="original">{out}{flat.slice(pos)}</blockquote>;
}

export default function Checker() {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState<{ text: string; result: ScanResult } | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [config, setConfig] = useState({ ai: false, reports: false });
  const [matches, setMatches] = useState<Match[]>([]);
  const [online, setOnline] = useState<LinkReport | null>(null);
  const [explained, setExplained] = useState("");
  const [language, setLanguage] = useState("English");
  const [reporting, setReporting] = useState<"idle" | "review" | "sent">("idle");
  const [notice, setNotice] = useState("");
  const [over, setOver] = useState(false);
  const out = useRef<HTMLElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const run = useRef(0);

  const check = useCallback((value: string) => {
    const t = value.trim();
    if (!t) { setError("Paste something to check first."); return; }
    const id = ++run.current;
    const result = scan(t);
    setError(""); setNotice(""); setMatches([]); setOnline(null); setExplained(""); setReporting("idle");
    setChecked({ text: t, result });
    requestAnimationFrame(() => { out.current?.focus({ preventScroll: true }); out.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  }, []);

  // Runs after both the check and the settings are there, whichever comes first.
  useEffect(() => {
    if (!config.reports || !checked) return;
    const id = run.current, { domains, phones, upiIds } = checked.result.indicators;
    post<{ matches: Match[] }>("/api/lookup", { signature: signature(redact(checked.text, { keepIndicators: true })), indicators: { domains, phones, upiIds } }).then((r) => { if (run.current === id) setMatches(r.matches); }).catch(() => {});
  }, [checked, config.reports]);

  const handleImage = useCallback(async (blob: Blob) => {
    setError(""); setBusy("Reading the picture on your device…");
    try { const got = await readImage(blob, (p) => setBusy(`Reading the text in the picture… ${p}%`)); setText(got.text); check(got.text); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(""); }
  }, [check]);

  useEffect(() => {
    fetch("/api/config").then((r) => r.json()).then(setConfig).catch(() => {});
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    const h = location.hash;
    if (h.startsWith("#text=")) { const t = decodeURIComponent(h.slice(6)); setText(t); check(t); }
    if (h === "#shared-image") caches.open("shared").then(async (c) => { const r = await c.match("/shared-image"); await c.delete("/shared-image"); if (r) handleImage(await r.blob()); });
    if (h) history.replaceState(null, "", location.pathname);
  }, [check, handleImage]);

  const result = checked?.result;
  const link = result?.indicators.urls[0] ?? (result?.kind === "url" ? checked?.text : undefined);
  const view = useMemo(() => (checked && online?.findings.length ? scan(checked.text, { extra: online.findings }) : result), [checked, online, result]);
  const act = async (label: string, fn: () => Promise<void>) => { setBusy(label); setError(""); try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(""); } };

  const share = async () => {
    if (!view) return;
    const msg = `Be careful with this message${view.scamType ? ` (${TYPE_NAMES[view.scamType].toLowerCase()})` : ""}. Warning signs:\n${view.findings.slice(0, 4).map((f) => "- " + f.title).join("\n")}\nDon't click, pay or reply until you've confirmed it another way.\n${location.origin}`;
    try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); setNotice("Warning copied. Paste it into your family group."); } } catch { /* the person closed the share sheet */ }
  };

  return (
    <>
      <section className="ask">
        <h1>Got something suspicious?<br />Check it before you tap, pay or reply.</h1>
        <form onSubmit={(e) => { e.preventDefault(); check(text); }}
          className={over ? "panel over" : "panel"} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f?.type.startsWith("image/")) handleImage(f); else if (f && f.size < 5e6) f.text().then((t) => { setText(t); check(t); }); else setText(e.dataTransfer.getData("text")); }}>
          <label htmlFor="input">Paste a message, link, email or phone number</label>
          <textarea id="input" value={text} rows={5} spellCheck={false} onChange={(e) => setText(e.target.value)} placeholder="Example: Your account will be blocked today, update KYC…"
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) check(text); }}
            onPaste={(e) => { const img = [...e.clipboardData.files].find((f) => f.type.startsWith("image/")); if (img) { e.preventDefault(); handleImage(img); } }} />
          <div className="row">
            <button className="primary" type="submit" disabled={!!busy}>Check it</button>
            <button type="button" className="plain" onClick={() => file.current?.click()} disabled={!!busy}>Use a screenshot or QR code</button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) handleImage(f); }} />
            {text.trim() && <span className="kind">Looks like a {KIND[detectKind(text)]}</span>}
          </div>
          <p className="status" role="status">{busy}</p>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <p className="private">The check runs on your device. {config.reports ? "To match community reports, we send a one-way fingerprint plus any links, phone numbers and UPI IDs. The message itself stays with you unless you report it or ask for an AI explanation." : `The message stays with you${config.ai ? " unless you ask for an AI explanation" : ""}.`}</p>
        {!checked && <p className="try">See how it works: {EXAMPLES.map(([n, v]) => <button key={n} type="button" className="link" onClick={() => { setText(v); check(v); }}>{n}</button>)}</p>}
      </section>

      {checked && view && (
        <section className={`verdict v-${view.level}`} ref={out} tabIndex={-1} aria-label="Result">
          <div className="banner">
            <Sign level={view.level} />
            <div><h2>{HEAD[view.level][0]}</h2><p>{HEAD[view.level][1]}</p>{view.scamType && view.level !== "none-found" && <p className="type">Closest pattern: {TYPE_NAMES[view.scamType]}</p>}</div>
          </div>
          {matches[0] && <p className="known"><strong>{matches[0].reports} people reported {matches[0].sharedIndicator ? "the same link, number or UPI ID" : "nearly the same message"}.</strong> Last seen {new Date(matches[0].lastSeen).toLocaleDateString()}. Reports come from the public and are not verified.</p>}
          <div className="cols">
            <div>
              <h3>What to do now</h3>
              <ul className="steps">{view.nextSteps.map((s) => <li key={s}>{s}</li>)}</ul>
              <div className="acts">
                {view.level !== "none-found" && <button className="plain" onClick={share}>Warn someone</button>}
                {link && !online && <button className="plain" disabled={!!busy} onClick={() => act("Following the link safely…", async () => setOnline(await post("/api/link", { url: link })))}>{SHORTENERS.has(view.indicators.domains[0]) ? "Reveal where the link goes" : "Look up this link online"}</button>}
                {config.reports && view.kind !== "phone" && reporting === "idle" && view.level !== "none-found" && <button className="plain" onClick={() => setReporting("review")}>Report this scam</button>}
              </div>
              {notice && <p role="status" className="notice">{notice}</p>}
              {busy && <p role="status" className="notice">{busy}</p>}
              {online && <div className="online"><h3>Link lookup</h3><p>Ends at <code>{online.finalUrl}</code>{online.hops.length > 1 && ` after ${online.hops.length - 1} redirect${online.hops.length > 2 ? "s" : ""}`}</p>{online.notes.map((n) => <p key={n}>{n}</p>)}</div>}
              {reporting === "review" && (
                <div className="online"><h3>This is what will be sent</h3><blockquote className="original">{redact(checked.text, { keepIndicators: true })}</blockquote>
                  <p>Names, cards, ID numbers and codes are removed. Links, UPI IDs and phone numbers stay, so others can be warned. If your own number appears, delete it from the box above and check again.</p>
                  <div className="acts"><button className="primary" disabled={!!busy} onClick={() => act("Sending the report…", async () => { const r = await post<{ reports: number; counted: boolean }>("/api/reports", { text: redact(checked.text, { keepIndicators: true }) }); setReporting("sent"); setNotice(r.counted ? `Report sent. ${r.reports === 1 ? "You're the first to report this one." : `${r.reports} people have reported it.`}` : "You already reported this one."); })}>Send report</button><button className="plain" onClick={() => setReporting("idle")}>Cancel</button></div>
                </div>)}
              {config.ai && view.kind !== "phone" && (
                <div className="online"><h3>Explain it simply</h3>
                  {explained ? <p className="ai">{explained}</p> : <div className="acts"><label>Language <select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGS.map((l) => <option key={l}>{l}</option>)}</select></label><button className="plain" disabled={!!busy} onClick={() => act("Writing an explanation…", async () => setExplained((await post<{ text: string }>("/api/explain", { text: redact(checked.text), language })).text))}>Explain with AI</button></div>}
                  <p className="fine">Sends the message, with personal details removed, to the AI service this site is set up with.</p>
                </div>)}
            </div>
            <div>
              <h3>{view.findings.length ? "What we noticed" : "What we looked for"}</h3>
              {view.findings.length ? <ul className="findings">{view.findings.map((f) => <li key={f.id} data-sev={f.severity}><h4>{f.title}</h4><p>{f.detail}</p></li>)}</ul> : <p>Fake prizes, threats, requests for codes or fees, imitation web addresses, risky downloads and other known tricks.</p>}
              {view.kind === "message" && view.findings.length > 0 && <><h3>In the message</h3><Highlighted text={checked.text} findings={view.findings} /></>}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
