import { scan, type ScanResult } from "../../src/engine";
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const TITLES = { high: "Stop. This looks like a scam", caution: "Slow down and check first", "none-found": "No known warning signs. That doesn't prove it's genuine." };

function render(r: ScanResult) {
  const out = $("out");
  out.dataset.level = r.level;
  const h = document.createElement("strong"); h.textContent = TITLES[r.level];
  const ul = document.createElement("ul");
  for (const f of r.findings.slice(0, 6)) { const li = document.createElement("li"); li.textContent = f.title; li.title = f.detail; ul.append(li); }
  out.replaceChildren(h, ul);
}
$("form").addEventListener("submit", (e) => { e.preventDefault(); const v = $<HTMLTextAreaElement>("text").value.trim(); if (v) render(scan(v)); });
chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  if (tab?.url && /^https?:/.test(tab.url)) { $("site").textContent = new URL(tab.url).hostname; render(scan(tab.url, { kind: "url" })); }
  else $("site").textContent = "Open a website, or paste a message below";
});
