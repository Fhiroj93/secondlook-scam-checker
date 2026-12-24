import { scan } from "../../src/engine";

const LEVEL_BADGE = { high: ["!", "#b5121b"], caution: ["?", "#8a6a00"], "none-found": ["", "#00573f"] } as const;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "text", title: "Check this text for scam signs", contexts: ["selection"] });
  chrome.contextMenus.create({ id: "link", title: "Check this link for scam signs", contexts: ["link"] });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const input = info.menuItemId === "link" ? info.linkUrl : info.selectionText;
  if (!input || !tab?.id) return;
  const r = scan(input);
  show(tab.id, { level: r.level, title: r.level === "high" ? "This looks like a scam" : r.level === "caution" ? "Check this first" : "No known warning signs. That doesn't prove it's genuine", points: r.findings.slice(0, 5).map((f) => f.title), leave: false });
});

chrome.tabs.onUpdated.addListener(async (tabId, change, tab) => {
  if (change.status !== "complete" || !tab.url || !/^https?:/.test(tab.url)) return;
  const r = scan(tab.url, { kind: "url" });
  const [text, color] = LEVEL_BADGE[r.level];
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => {});
  if (r.level !== "high") return;
  const host = new URL(tab.url).hostname;
  const { trusted = [] } = (await chrome.storage.local.get("trusted")) as { trusted?: string[] };
  if (trusted.includes(host)) return;
  show(tabId, { level: r.level, title: "Be careful on this website", points: r.findings.slice(0, 4).map((f) => f.title), leave: true });
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== "trust" || !sender.tab?.url) return;
  const host = new URL(sender.tab.url).hostname;
  chrome.storage.local.get("trusted").then(({ trusted = [] }) => chrome.storage.local.set({ trusted: [...new Set([...(trusted as string[]), host])].slice(-500) }));
});

interface Notice { level: string; title: string; points: string[]; leave: boolean }
function show(tabId: number, notice: Notice) {
  chrome.scripting.executeScript({ target: { tabId }, func: banner, args: [notice] }).catch(() => {});
}

/** Runs inside the page. A closed shadow root keeps the page from restyling or reading the warning. */
function banner(n: Notice) {
  document.getElementById("secondlook-host")?.remove();
  const host = document.createElement("div");
  host.id = "secondlook-host";
  host.style.cssText = "all:initial;position:fixed;inset:0 0 auto 0;z-index:2147483647";
  const root = host.attachShadow({ mode: "closed" });
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text = "") => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = text; return e; };
  const high = n.level === "high";
  const box = el("div", `font:500 16px/1.45 system-ui,sans-serif;padding:16px 20px;display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap;box-shadow:0 2px 14px #0006;${high ? "background:#b5121b;color:#fff" : n.level === "caution" ? "background:#ffcd00;color:#14211c" : "background:#1d4f91;color:#fff"}`);
  box.setAttribute("role", "alert");
  const body = el("div", "flex:1;min-width:260px");
  body.append(el("div", "font-size:20px;font-weight:800", n.title));
  for (const p of n.points) body.append(el("div", "margin-top:2px", "• " + p));
  const acts = el("div", "display:flex;gap:10px");
  const btn = (label: string, fn: () => void) => { const b = el("button", "font:700 15px system-ui,sans-serif;padding:10px 16px;border-radius:6px;border:2px solid #14211c;background:#fff;color:#14211c;cursor:pointer", label); b.addEventListener("click", (e) => { if (e.isTrusted) fn(); }); acts.append(b); };
  if (n.leave) { btn("Leave this site", () => { location.href = "about:blank"; }); btn("I trust this site", () => { chrome.runtime.sendMessage({ type: "trust" }); host.remove(); }); }
  else btn("Close", () => host.remove());
  box.append(body, acts); root.append(box); document.documentElement.append(host);
}
