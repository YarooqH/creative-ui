// Lantern Wishes API, a Cloudflare Worker on D1.
//
//   GET  /wishes?limit=60          recent visible wishes, newest first
//   GET  /wishes?since=<ms>        wishes released after a time
//   POST /wishes {text}            release a wish (filtered, rate-limited)
//   POST /wishes/:id/report        report a wish; hidden after N reports
//   GET  /admin/reported           (Bearer ADMIN_TOKEN) wishes with reports
//   POST /admin/wishes/:id/hide    (Bearer ADMIN_TOKEN) hide a wish
//   POST /admin/wishes/:id/show    (Bearer ADMIN_TOKEN) show it again
//
// Addresses are never stored: each caller is a salted SHA-256 of their IP.

import { check, clean } from "./filter.js";

const SEND_GAP = 20e3;        // one wish per 20 s per caller
const SEND_DAY = 12;          // and 12 per day
const REPORT_DAY = 30;        // reports per caller per day
const DAY = 864e5;

export default {
  async fetch(req, env) {
    const origin = req.headers.get("origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
    const cors = {
      "access-control-allow-origin": allowed.includes(origin) ? origin : allowed[0] || "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type, authorization",
      "access-control-max-age": "86400",
      vary: "origin",
    };
    const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors, ...extra } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const url = new URL(req.url), path = url.pathname.replace(/\/+$/, "");
    try {
      if (req.method === "GET" && path === "/wishes") {
        const since = Number(url.searchParams.get("since")) || 0;
        const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 60));
        const rows = since
          ? await env.DB.prepare("SELECT id, text, at FROM wishes WHERE hidden = 0 AND at > ? ORDER BY at DESC LIMIT 50").bind(since).all()
          : await env.DB.prepare("SELECT id, text, at FROM wishes WHERE hidden = 0 ORDER BY at DESC LIMIT ?").bind(limit).all();
        const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM wishes WHERE hidden = 0").first("n");
        return json({ wishes: rows.results, total }, 200, { "cache-control": "public, max-age=5" });
      }

      if (req.method === "POST" && path === "/wishes") {
        if (allowed.length && !allowed.includes(origin)) return json({ error: "Not from here." }, 403);
        const body = await req.json().catch(() => ({}));
        const bad = check(body.text);
        if (bad) return json({ error: bad }, 422);
        const text = clean(body.text), ip = await caller(req, env), now = Date.now();
        const recent = await env.DB.prepare("SELECT COUNT(*) AS n, MAX(at) AS last FROM wishes WHERE ip = ? AND at > ?").bind(ip, now - DAY).first();
        if (recent.last && now - recent.last < SEND_GAP) return json({ error: "Let that one rise first. Try again in a few seconds." }, 429);
        if (recent.n >= SEND_DAY) return json({ error: "That's a lot of wishes for one night. Come back tomorrow." }, 429);
        const dupe = await env.DB.prepare("SELECT 1 FROM wishes WHERE ip = ? AND text = ? AND at > ?").bind(ip, text, now - DAY).first();
        if (dupe) return json({ error: "That wish is already on the river." }, 409);
        const row = await env.DB.prepare("INSERT INTO wishes (text, at, ip) VALUES (?, ?, ?) RETURNING id, text, at").bind(text, now, ip).first();
        return json({ wish: row }, 201);
      }

      let m = path.match(/^\/wishes\/(\d+)\/report$/);
      if (req.method === "POST" && m) {
        const id = Number(m[1]), ip = await caller(req, env), now = Date.now();
        const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE ip = ? AND at > ?").bind(ip, now - DAY).first("n");
        if (n >= REPORT_DAY) return json({ ok: true });
        const ins = await env.DB.prepare("INSERT OR IGNORE INTO reports (wish_id, ip, at) VALUES (?, ?, ?)").bind(id, ip, now).run();
        if (ins.meta.changes) {
          const limit = Number(env.HIDE_AFTER_REPORTS) || 3;
          await env.DB.prepare("UPDATE wishes SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= ? THEN 1 ELSE hidden END WHERE id = ?").bind(limit, id).run();
        }
        return json({ ok: true });
      }

      if (path.startsWith("/admin/")) {
        if (!env.ADMIN_TOKEN || req.headers.get("authorization") !== `Bearer ${env.ADMIN_TOKEN}`) return json({ error: "No." }, 401);
        if (req.method === "GET" && path === "/admin/reported") {
          const rows = await env.DB.prepare("SELECT id, text, at, reports, hidden FROM wishes WHERE reports > 0 ORDER BY reports DESC, at DESC LIMIT 200").all();
          return json({ wishes: rows.results });
        }
        m = path.match(/^\/admin\/wishes\/(\d+)\/(hide|show)$/);
        if (req.method === "POST" && m) {
          await env.DB.prepare("UPDATE wishes SET hidden = ? WHERE id = ?").bind(m[2] === "hide" ? 1 : 0, Number(m[1])).run();
          return json({ ok: true });
        }
      }
      return json({ error: "Not found." }, 404);
    } catch (e) {
      return json({ error: "The river is busy. Try again in a moment." }, 500);
    }
  },
};

async function caller(req, env) {
  const ip = req.headers.get("cf-connecting-ip") || "0.0.0.0";
  const data = new TextEncoder().encode(`${env.SALT || "lantern"}:${ip}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
