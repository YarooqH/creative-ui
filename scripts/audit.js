#!/usr/bin/env node
// Load-time and accessibility audit for the landing page, the gallery and every built piece.
//
//   npm i --no-save axe-core      # once, for the accessibility checks
//   node scripts/audit.js         # prints a table, exits 1 if a page is slow or has serious issues
//
// Each page loads over a throttled connection (20 Mbps down, 40 ms latency, a typical laptop
// on home broadband) with a cold cache. "Load" is the time to the load event; the budget is 2 s.
// Accessibility runs axe-core (WCAG 2 A/AA) and counts serious and critical violations.

const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const BUDGET_MS = 2000;
let axeSource = null;
try { axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js", { paths: [ROOT] }), "utf8"); } catch {}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".woff2": "font/woff2", ".jpg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".mp4": "video/mp4",
  ".svg": "image/svg+xml", ".glb": "model/gltf-binary", ".wav": "audio/wav", ".mp3": "audio/mpeg" };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r(server)));
}

(async () => {
  const { days } = JSON.parse(fs.readFileSync(path.join(ROOT, "days.json"), "utf8"));
  const pages = [["landing", ""], ["gallery", "gallery/"],
    ...days.filter((d) => d.status === "built" && fs.existsSync(path.join(ROOT, d.folder))).map((d) => [d.folder, `${d.folder}/`])];

  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const rows = [];
  let failed = 0;

  for (const [name, url] of pages) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 40, downloadThroughput: (20 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8,
    });
    let bytes = 0;
    cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

    const t0 = Date.now();
    await page.goto(base + url, { waitUntil: "load", timeout: 30000 }).catch((e) => errors.push(e.message));
    const load = Date.now() - t0;
    await page.waitForTimeout(600);

    let a11y = "–", serious = 0, notes = [];
    if (axeSource) {
      await page.addScriptTag({ content: axeSource });
      const res = await page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length }));
      });
      const bad = res.filter((v) => v.impact === "serious" || v.impact === "critical");
      serious = bad.reduce((s, v) => s + v.n, 0);
      a11y = String(serious);
      notes = res.map((v) => `${v.id}(${v.impact[0]}×${v.n})`);
    }
    const slow = load > BUDGET_MS;
    if (slow || serious || errors.length) failed++;
    rows.push({ name, load, kb: Math.round(bytes / 1024), a11y, flag: slow || serious || errors.length ? "✗" : "✓", notes: [...notes, ...errors.slice(0, 2)].join(" ") });
    await ctx.close();
  }
  await browser.close();
  server.close();

  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${pad("page", 10)} ${pad("load ms", 8)} ${pad("kB", 7)} ${pad("a11y", 5)} ok  notes`);
  for (const r of rows) console.log(`${pad(r.name, 10)} ${pad(r.load, 8)} ${pad(r.kb, 7)} ${pad(r.a11y, 5)} ${r.flag}   ${r.notes}`);
  if (!axeSource) console.log("\n(axe-core not installed: run `npm i --no-save axe-core` for the accessibility column)");
  process.exit(failed ? 1 : 0);
})();
