// Eraser Wipe: each finished page sits under a pencil sketch of itself. The
// sketch is drawn from the real layout (boxes, headings, lines of copy), so
// rubbing it out uncovers exactly what was planned. Crumbs fall off the sheet.

const card = document.getElementById("card");
const sketch = document.getElementById("sketch");
const sctx = sketch.getContext("2d");
const crumbCanvas = document.getElementById("crumbs");
const cctx = crumbCanvas.getContext("2d");
const pages = [...document.querySelectorAll(".page")];

const PAPER = "#fbfaf6";
const LEAD = "44,45,48";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

let seed = 38;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const jit = (s) => (rand() - 0.5) * 2 * s;

let page = 0;
let W = 0, H = 0, dpr = 1;
let items = [];         // sketch strokes in drawing order
let drawStart = 0, drawDur = 1;
let state = "drawing";  // drawing | rubbing | revealed
let fade = null;        // {t0} while the leftover sketch fades
let grain = null;

/* ---------- pencil strokes ---------- */

// A hand line: slight bow, wobble and overshoot at both ends.
function handLine(x1, y1, x2, y2, opts = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(6, Math.round(len / 7));
  const over = opts.over ?? Math.min(6, len * 0.05);
  const ux = (x2 - x1) / (len || 1), uy = (y2 - y1) / (len || 1);
  const nx = -uy, ny = ux;
  const bow = jit(Math.min(4, len * 0.012));
  const a = { x: x1 - ux * over * rand(), y: y1 - uy * over * rand() };
  const b = { x: x2 + ux * over * rand(), y: y2 + uy * over * rand() };
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const off = Math.sin(t * Math.PI) * bow + jit(0.5);
    pts.push({ x: a.x + (b.x - a.x) * t + nx * off, y: a.y + (b.y - a.y) * t + ny * off });
  }
  return { kind: "path", pts, w: opts.w ?? 1.5, a: opts.a ?? 0.78, len };
}

function wobblyCircle(cx, cy, r) {
  const pts = [];
  const n = 40, start = rand() * Math.PI * 2, sweep = Math.PI * 2.15;
  for (let i = 0; i <= n; i++) {
    const t = start + (i / n) * sweep;
    const rr = r * (1 + jit(0.03) + (i / n) * 0.06);
    pts.push({ x: cx + Math.cos(t) * rr, y: cy + Math.sin(t) * rr });
  }
  return { kind: "path", pts, w: 1.5, a: 0.78, len: r * 7 };
}

function rectItems(x, y, w, h, opts = {}) {
  const i = opts.inset ?? 0;
  return [
    handLine(x + i, y + i, x + w - i, y + i, opts),
    handLine(x + w - i, y + i, x + w - i, y + h - i, opts),
    handLine(x + w - i, y + h - i, x + i, y + h - i, opts),
    handLine(x + i, y + h - i, x + i, y + i, opts),
  ];
}

// A loose zig-zag scribble standing in for a line of copy.
function scribble(x, y, w, h) {
  const pts = [];
  const step = h * 0.45;
  let px = x;
  let up = true;
  while (px < x + w) {
    pts.push({ x: px + jit(0.8), y: y + (up ? 0 : h) + jit(h * 0.15) });
    px += step * (0.7 + rand() * 0.6);
    up = !up;
  }
  return { kind: "path", pts, w: 1.1, a: 0.55, len: w * 1.6 };
}

function buildSketch() {
  const cr = card.getBoundingClientRect();
  const el = pages[page];
  const out = [];
  // margin guides, faint
  out.push(handLine(W * 0.035, H * 0.04, W * 0.035, H * 0.96, { w: 1, a: 0.22, over: 0 }));
  for (const node of el.querySelectorAll("[data-sk]")) {
    const r = node.getBoundingClientRect();
    const x = r.left - cr.left, y = r.top - cr.top, w = r.width, h = r.height;
    if (!w || !h) continue;
    const kind = node.dataset.sk;
    if (kind === "title") {
      const cs = getComputedStyle(node);
      const size = parseFloat(cs.fontSize);
      // break the heading where the real one wraps
      const lines = wrap(node.textContent, `${cs.fontWeight} ${size}px ${cs.fontFamily}`, w + 2);
      const lh = parseFloat(cs.lineHeight) || size * 1.05;
      lines.forEach((t, k) => {
        out.push({
          kind: "text", text: t, font: `${cs.fontWeight} ${size}px ${cs.fontFamily}`,
          x: x + jit(1.5), y: y + lh * k + lh * 0.8, w, len: w * 1.1,
          rot: jit(0.012),
        });
      });
    } else if (kind === "text") {
      const cs = getComputedStyle(node);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
      const n = Math.max(1, Math.round(h / lh));
      const xh = parseFloat(cs.fontSize) * 0.42;
      for (let k = 0; k < n; k++) {
        const lw = k === n - 1 && n > 1 ? w * (0.45 + rand() * 0.35) : w * (0.9 + rand() * 0.1);
        out.push(scribble(x, y + lh * k + (lh - xh) / 2, lw, xh));
      }
    } else if (kind === "box") {
      out.push(...rectItems(x, y, w, h));
      if (node.classList.contains("art")) {
        out.push(handLine(x + 8, y + 8, x + w - 8, y + h - 8, { a: 0.4, w: 1.1 }));
        out.push(handLine(x + w - 8, y + 8, x + 8, y + h - 8, { a: 0.4, w: 1.1 }));
      }
    } else if (kind === "button") {
      const r2 = h / 2;
      out.push(handLine(x + r2, y, x + w - r2, y));
      out.push(handLine(x + r2, y + h, x + w - r2, y + h));
      out.push(arc(x + r2, y + r2, r2, Math.PI / 2, Math.PI * 1.5));
      out.push(arc(x + w - r2, y + r2, r2, -Math.PI / 2, Math.PI / 2));
      out.push(scribble(x + w * 0.22, y + h * 0.4, w * 0.56, h * 0.22));
    } else if (kind === "circle") {
      out.push(wobblyCircle(x + w / 2, y + h / 2, w / 2));
      // hatching inside, darker for softer leads
      const dark = [...node.parentNode.parentNode.children].indexOf(node.parentNode);
      const n = 4 + dark * 4;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const yy = y + h * t, half = Math.sqrt(Math.max(0, 0.25 - (t - 0.5) ** 2)) * w;
        out.push(handLine(x + w / 2 - half + 2, yy + 3, x + w / 2 + half - 2, yy - 3, { w: 1, a: 0.5, over: 1 }));
      }
    }
  }
  // drawing order: top to bottom, left to right, like a person would
  out.forEach((it) => (it.key = it.kind === "text" ? it.y - 20 : Math.min(...it.pts.map((p) => p.y)) + Math.min(...it.pts.map((p) => p.x)) * 0.05));
  out.sort((a, b) => a.key - b.key);
  // timing proportional to length
  let t = 0;
  const total = out.reduce((s, it) => s + it.len, 0);
  for (const it of out) {
    it.t0 = t;
    it.t1 = t + it.len / total;
    t = it.t1;
    it.done = 0;
  }
  return out;
}

function arc(cx, cy, r, a0, a1) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const a = a0 + ((a1 - a0) * i) / 12;
    pts.push({ x: cx + Math.cos(a) * (r + jit(0.5)), y: cy + Math.sin(a) * (r + jit(0.5)) });
  }
  return { kind: "path", pts, w: 1.5, a: 0.78, len: r * 3 };
}

function wrap(text, font, maxW) {
  sctx.font = font;
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const wd of words) {
    const t = cur ? cur + " " + wd : wd;
    if (sctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; }
    else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Draw the part of each stroke between its last drawn fraction and f.
function drawUpTo(f) {
  sctx.save();
  sctx.scale(dpr, dpr);
  sctx.lineCap = "round";
  sctx.lineJoin = "round";
  for (const it of items) {
    const local = clamp((f - it.t0) / (it.t1 - it.t0 || 1), 0, 1);
    if (local <= it.done) continue;
    if (it.kind === "path") {
      const n = it.pts.length - 1;
      const i0 = Math.floor(it.done * n), i1 = Math.ceil(local * n);
      // two light passes, the second slightly offset, reads as graphite
      for (const [dx, dy, a] of [[0, 0, it.a], [0.6, 0.4, it.a * 0.45]]) {
        sctx.strokeStyle = `rgba(${LEAD},${a})`;
        sctx.lineWidth = it.w;
        sctx.beginPath();
        sctx.moveTo(it.pts[i0].x + dx, it.pts[i0].y + dy);
        for (let i = i0 + 1; i <= i1; i++) sctx.lineTo(it.pts[i].x + dx, it.pts[i].y + dy);
        sctx.stroke();
      }
    } else {
      sctx.save();
      sctx.beginPath();
      sctx.rect(it.x - 6 + it.w * it.done * 1.05, it.y - 200, it.w * (local - it.done) * 1.05 + 1, 400);
      sctx.clip();
      sctx.translate(it.x, it.y);
      sctx.rotate(it.rot);
      sctx.font = it.font;
      sctx.lineWidth = 1.1;
      sctx.strokeStyle = `rgba(${LEAD},0.8)`;
      sctx.strokeText(it.text, 0, 0);
      sctx.fillStyle = `rgba(${LEAD},0.16)`;
      sctx.fillText(it.text, 0.8, 0.6);
      sctx.restore();
    }
    it.done = local;
  }
  sctx.restore();
}

function makeGrain() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rand();
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 251;
    img.data[i + 3] = v > 0.72 ? 120 + v * 100 : 0;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function clearSheet() {
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = "source-over";
  sctx.globalAlpha = 1;
  sctx.fillStyle = PAPER;
  sctx.fillRect(0, 0, sketch.width, sketch.height);
}

function startSketch(now, instant = false) {
  for (const [i, p] of pages.entries()) p.hidden = i !== page;
  sketch.style.opacity = 1;
  fade = null;
  clearSheet();
  items = buildSketch();
  drawStart = now;
  drawDur = instant ? 1 : 2400;
  state = "drawing";
  if (instant) { drawUpTo(1); finishDrawing(); }
}

function finishDrawing() {
  // lay paper tooth over the finished drawing so strokes break up like graphite
  if (!grain) grain = makeGrain();
  sctx.save();
  sctx.globalAlpha = 0.55;
  sctx.fillStyle = sctx.createPattern(grain, "repeat");
  sctx.fillRect(0, 0, sketch.width, sketch.height);
  sctx.restore();
  state = "rubbing";
}

/* ---------- erasing ---------- */

let rubbing = false, last = null, rubbedSince = 0;

function local(e) {
  const r = sketch.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, cx: e.clientX, cy: e.clientY };
}

function rub(a, b) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const R = clamp(W * 0.028, 14, 26);
  sctx.save();
  sctx.scale(dpr, dpr);
  sctx.globalCompositeOperation = "destination-out";
  sctx.lineCap = "round";
  sctx.lineJoin = "round";
  // a soft-edged rubber: a wide faint pass and a narrower firm one
  sctx.strokeStyle = "rgba(0,0,0,0.28)";
  sctx.lineWidth = R * 2.3;
  sctx.beginPath(); sctx.moveTo(a.x, a.y); sctx.lineTo(b.x + 0.01, b.y); sctx.stroke();
  sctx.strokeStyle = "rgba(0,0,0,0.5)";
  sctx.lineWidth = R * 1.5;
  sctx.beginPath(); sctx.moveTo(a.x, a.y); sctx.lineTo(b.x + 0.01, b.y); sctx.stroke();
  sctx.restore();
  rubbedSince += len;
  while (rubbedSince > 15) {
    rubbedSince -= 15;
    const t = rand();
    spawnCrumb(a.cx + (b.cx - a.cx) * t + jit(R * 0.7), a.cy + (b.cy - a.cy) * t + jit(R * 0.7), b.cx - a.cx);
  }
}

sketch.addEventListener("pointerdown", (e) => {
  if (state !== "rubbing") return;
  rubbing = true;
  sketch.setPointerCapture?.(e.pointerId);
  last = local(e);
  rub(last, { ...last, x: last.x + 0.5 });
});
sketch.addEventListener("pointermove", (e) => {
  if (!rubbing) return;
  const p = local(e);
  rub(last, p);
  last = p;
});
const stop = () => { rubbing = false; last = null; };
sketch.addEventListener("pointerup", stop);
sketch.addEventListener("pointercancel", stop);

// How much of the sheet is gone, sampled small.
const probe = document.createElement("canvas");
probe.width = 48; probe.height = 36;
const pctx = probe.getContext("2d", { willReadFrequently: true });
function cleared() {
  pctx.clearRect(0, 0, 48, 36);
  pctx.drawImage(sketch, 0, 0, 48, 36);
  const d = pctx.getImageData(0, 0, 48, 36).data;
  let gone = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 120) gone++;
  return gone / (48 * 36);
}

/* ---------- crumbs ---------- */

const crumbs = [];
const CRUMB_COLORS = ["#e7a0aa", "#d58c97", "#b98f95", "#9d8f93", "#f0b7bf"];
function spawnCrumb(x, y, dir) {
  if (crumbs.length > 500) crumbs.shift();
  crumbs.push({
    x, y,
    vx: jit(60) + Math.sign(dir || jit(1)) * 30,
    vy: -40 - rand() * 80,
    r: 1.4 + rand() * 2.6,
    long: 1.4 + rand() * 1.6,
    rot: rand() * Math.PI,
    c: CRUMB_COLORS[Math.floor(rand() * CRUMB_COLORS.length)],
    landed: false,
  });
}

function stepCrumbs(dt) {
  const cr = card.getBoundingClientRect();
  const floorY = cr.bottom;
  const mid = (cr.left + cr.right) / 2;
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i];
    c.vy += 1400 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    const onSheet = c.x > cr.left && c.x < cr.right;
    if (onSheet && c.y + c.r > floorY && c.y - c.vy * dt + c.r <= floorY + 1) {
      // land on the bottom edge of the sheet, bounce a little, then roll off
      c.y = floorY - c.r;
      c.vy = Math.abs(c.vy) > 120 ? -c.vy * 0.28 : 0;
      c.vx = c.vx * 0.9 + Math.sign(c.x - mid || 1) * 40 * dt * 60;
      c.landed = true;
    }
    c.rot += (c.vx * dt) / c.r;
    if (c.y > innerHeight + 30 || c.x < -30 || c.x > innerWidth + 30) crumbs.splice(i, 1);
  }
}

function drawCrumbs() {
  const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (crumbCanvas.width !== w || crumbCanvas.height !== h) { crumbCanvas.width = w; crumbCanvas.height = h; }
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cctx.clearRect(0, 0, innerWidth, innerHeight);
  for (const c of crumbs) {
    cctx.save();
    cctx.translate(c.x, c.y);
    cctx.rotate(c.rot);
    cctx.fillStyle = c.c;
    cctx.beginPath();
    cctx.ellipse(0, 0, c.r * c.long, c.r, 0, 0, Math.PI * 2);
    cctx.fill();
    cctx.fillStyle = "rgba(44,45,48,0.35)";
    cctx.beginPath();
    cctx.ellipse(c.r * 0.3, c.r * 0.2, c.r * c.long * 0.4, c.r * 0.35, 0, 0, Math.PI * 2);
    cctx.fill();
    cctx.restore();
  }
}

/* ---------- loop ---------- */

let lastT = 0, lastProbe = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - (lastT || now)) / 1000);
  lastT = now;
  if (state === "drawing") {
    const f = clamp((now - drawStart) / drawDur, 0, 1);
    drawUpTo(1 - Math.pow(1 - f, 1.6));
    if (f >= 1) finishDrawing();
  } else if (state === "rubbing" && now - lastProbe > 200) {
    lastProbe = now;
    if (cleared() > 0.6) {
      state = "revealed";
      fade = { t0: now };
    }
  }
  if (fade) {
    const f = clamp((now - fade.t0) / 700, 0, 1);
    sketch.style.opacity = String(1 - f);
  }
  stepCrumbs(dt);
  drawCrumbs();
  requestAnimationFrame(frame);
}

function layout() {
  const r = card.getBoundingClientRect();
  W = r.width; H = r.height;
  dpr = Math.min(2, devicePixelRatio || 1);
  sketch.width = Math.round(W * dpr);
  sketch.height = Math.round(H * dpr);
}

document.getElementById("next").addEventListener("click", () => {
  page = (page + 1) % pages.length;
  startSketch(performance.now());
});
document.getElementById("redraw").addEventListener("click", () => startSketch(performance.now()));

let rt;
addEventListener("resize", () => {
  clearTimeout(rt);
  rt = setTimeout(() => { layout(); startSketch(performance.now(), true); }, 150);
});

await document.fonts.ready;
await Promise.all([document.fonts.load("40px 'Della Respira'"), document.fonts.load("600 16px 'Mona Sans'")]);
layout();
startSketch(performance.now());
requestAnimationFrame(frame);
