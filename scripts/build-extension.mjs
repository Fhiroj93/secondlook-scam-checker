// Bundles the browser extension into dist-extension/. It shares the detection engine with the web app.
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const out = "dist-extension";
const name = /APP_NAME = "([^"]+)"/.exec(readFileSync("src/config.ts", "utf8"))[1];
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
await build({ entryPoints: ["extension/src/background.ts", "extension/src/popup.ts"], bundle: true, format: "esm", target: "chrome116", outdir: out, minify: true, legalComments: "none" });
cpSync("extension/icons", `${out}/icons`, { recursive: true });
cpSync("extension/popup.html", `${out}/popup.html`);
writeFileSync(`${out}/manifest.json`, JSON.stringify({
  manifest_version: 3, name, version, minimum_chrome_version: "116",
  description: "Warns you about imitation websites and checks selected messages for scam signs. Works on your device.",
  permissions: ["tabs", "scripting", "contextMenus", "storage"], host_permissions: ["http://*/*", "https://*/*"],
  background: { service_worker: "background.js", type: "module" },
  action: { default_popup: "popup.html", default_icon: { 16: "icons/16.png", 48: "icons/48.png" } },
  icons: { 16: "icons/16.png", 48: "icons/48.png", 128: "icons/128.png" },
}, null, 2));
console.log(`Built ${name} ${version} in ${out}/. Load it from chrome://extensions with "Load unpacked".`);
