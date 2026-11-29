#!/usr/bin/env node
// Share cards for every built piece.
//
//   node scripts/share.js            # all built days
//   node scripts/share.js day-12     # one day
//
// For each built day it crops the poster to a 1200×630 card (<day>/media/og.jpg)
// and writes Open Graph and Twitter tags into <day>/index.html, between
// <!-- share --> and <!-- /share --> markers (added after the description if missing).
// Needs ffmpeg.

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const SITE = "https://yarooqh.github.io/creative-ui/";
const only = process.argv[2];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const { days } = JSON.parse(fs.readFileSync(path.join(ROOT, "days.json"), "utf8"));

let done = 0;
for (const d of days) {
  if (d.status !== "built" || !d.poster) continue;
  if (only && d.folder !== only) continue;
  const dir = path.join(ROOT, d.folder);
  const page = path.join(dir, "index.html");
  const poster = path.join(ROOT, d.poster);
  if (!fs.existsSync(page) || !fs.existsSync(poster)) continue;

  // 1200×630 card: fill and centre-crop the poster.
  const og = path.join(dir, "media", "og.jpg");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", poster,
    "-vf", "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630",
    "-q:v", "4", og]);

  let html = fs.readFileSync(page, "utf8");
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || d.build || "";
  const title = d.title;
  const url = `${SITE}${d.folder}/`;
  const block = [
    "<!-- share -->",
    `  <meta property="og:type" content="website">`,
    `  <meta property="og:title" content="${esc(title)}">`,
    `  <meta property="og:description" content="${desc}">`,
    `  <meta property="og:url" content="${url}">`,
    `  <meta property="og:image" content="${url}media/og.jpg">`,
    `  <meta property="og:image:width" content="1200">`,
    `  <meta property="og:image:height" content="630">`,
    `  <meta name="twitter:card" content="summary_large_image">`,
    "  <!-- /share -->",
  ].join("\n");
  if (html.includes("<!-- share -->")) {
    html = html.replace(/<!-- share -->[\s\S]*?<!-- \/share -->/, block);
  } else {
    html = html.replace(/(<meta name="description"[^>]*>\n)/, `$1  ${block}\n`);
  }
  fs.writeFileSync(page, html);
  done++;
}
console.log(`share cards: ${done} page${done === 1 ? "" : "s"}`);
