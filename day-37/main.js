// Frontier Bill: a wood-type launch bill. Each line is fitted to the measure by
// stretching or squeezing its type, so every line ends up a different width.
// Running the cursor over a line sends the press roller across it: a fresh
// impression with its own misregistration and its own block of wood grain.

const INK = { soot: [30, 25, 21], rust: [162, 58, 26] };
const PAPER = "#d4a970";

const LINES = [
  { text: "NOW ARRIVING", face: "900 {s}px Overpass", h: 0.07, ink: "soot" },
  { text: "THE", face: "{s}px Rye", h: 0.035, ink: "rust", w: 0.2 },
  { text: "SUNDOWN", face: "{s}px Rye", h: 0.14, ink: "rust" },
  { text: "LAMP", face: "900 {s}px Overpass", h: 0.21, ink: "soot" },
  { text: "WARM LIGHT FOR LONG EVENINGS", face: "800 {s}px Overpass", h: 0.026, ink: "soot", w: 0.82 },
  { text: "SATURDAY", face: "{s}px Rye", h: 0.075, ink: "soot" },
  { text: "THE 12TH OF DECEMBER", face: "800 {s}px Overpass", h: 0.036, ink: "rust" },
  { text: "AT ALL GOOD STORES", face: "{s}px Rye", h: 0.045, ink: "soot", w: 0.9 },
];

const canvas = document.getElementById("bill");
const ctx = canvas.getContext("2d");
document.getElementById("copy").textContent = LINES.map((l) => l.text.toLowerCase()).join(", ");

// Seeded random so every load prints the same first run.
let seed = 37;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

let W = 0, H = 0, dpr = 1;
let paper = null;   // paper texture canvas
let grain = null;   // big wood-grain alpha canvas, sampled at random offsets
const lines = [];   // laid-out lines with their impressions

/* ---------- textures ---------- */

function makePaper() {
  const c = document.createElement("canvas");
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext("2d");
  g.fillStyle = PAPER;
  g.fillRect(0, 0, c.width, c.height);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let s = 11;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < c.height; y++) {
    const ny = y / c.height;
    for (let x = 0; x < c.width; x++) {
      const nx = x / c.width;
      const i = (y * c.width + x) * 4;
      // fibre speckle plus a soft darkening toward the edges, like an old sheet
      const edge = Math.pow(Math.max(Math.abs(nx - 0.5) * 2, Math.abs(ny - 0.5) * 2), 6);
      const n = (r() - 0.5) * 14 - edge * 34;
      d[i] = clamp(d[i] + n, 0, 255);
      d[i + 1] = clamp(d[i + 1] + n * 0.92, 0, 255);
      d[i + 2] = clamp(d[i + 2] + n * 0.8, 0, 255);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Wood grain: wavy horizontal growth lines with knots, as an alpha mask
// (opaque where the block holds no ink).
function makeGrain() {
  const gw = Math.ceil(W * 1.8 * dpr), gh = Math.ceil(H * 1.4 * dpr);
  const c = document.createElement("canvas");
  c.width = gw; c.height = gh;
  const g = c.getContext("2d");
  const img = g.createImageData(gw, gh);
  const d = img.data;
  const knots = Array.from({ length: 18 }, () => ({ x: rand() * gw, y: rand() * gh, r: (20 + rand() * 60) * dpr }));
  const sc = 1 / dpr;
  let s = 5;
  const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let yy = y * sc + 7 * Math.sin(x * sc * 0.011) + 3 * Math.sin(x * sc * 0.037 + 1.7);
      for (const k of knots) {
        const dx = x - k.x, dy = y - k.y;
        const q = Math.exp(-(dx * dx + dy * dy) / (k.r * k.r));
        yy += q * 14 * Math.sign(dy || 1);
      }
      const xs = x * sc;
      // ring spacing drifts so growth lines bunch and spread like real wood
      const phase = yy * 0.62 + 3.1 * Math.sin(yy * 0.071 + 0.8) + 1.9 * Math.sin(yy * 0.193 + xs * 0.004) + 1.2 * Math.sin(yy * 0.031 - xs * 0.002);
      const ring = 0.5 + 0.5 * Math.sin(phase);
      const sharp = 6 + 10 * (0.5 + 0.5 * Math.sin(yy * 0.047 + xs * 0.003));
      const blotch = 0.55 + 0.45 * Math.sin(xs * 0.006 + yy * 0.009) * Math.sin(xs * 0.0023 - yy * 0.014 + 2);
      const v = Math.pow(ring, sharp) * 0.8 * blotch + (r() < 0.01 ? 0.85 : 0);
      d[(y * gw + x) * 4 + 3] = clamp(v * 255, 0, 255);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/* ---------- layout ---------- */

function layout() {
  const rect = canvas.getBoundingClientRect();
  W = Math.round(rect.width); H = Math.round(rect.height);
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr;
  paper = makePaper();
  if (!grain || grain.width < W * 1.8 * dpr) grain = makeGrain();

  const padX = W * 0.08, padY = H * 0.075;
  const innerH = H - padY * 2;
  const total = LINES.reduce((a, l) => a + l.h, 0);
  const gap = ((1 - total) * innerH) / (LINES.length - 1);
  let y = padY;
  const old = lines.splice(0);
  LINES.forEach((spec, i) => {
    const cap = spec.h * innerH;
    // measure cap height of this face at 100px, then size so caps fill the line
    ctx.font = spec.face.replace("{s}", 100);
    const m = ctx.measureText(spec.text);
    const size = (cap / m.actualBoundingBoxAscent) * 100;
    ctx.font = spec.face.replace("{s}", size);
    const natural = ctx.measureText(spec.text).width;
    const target = (W - padX * 2) * (spec.w || 1);
    const sx = clamp(target / natural, 0.42, 2.8);
    lines.push({
      spec, y, cap, size, sx, width: natural * sx, i,
      cur: old[i]?.cur || null, next: null, t0: 0, dur: 0,
    });
    y += cap + gap;
  });
  for (const l of lines) {
    if (l.cur) l.cur = impression(l, l.cur.p);
  }
}

/* ---------- printing ---------- */

// One pull of the press for a line. p holds the random state of this pull.
function impression(l, p) {
  const padY = l.cap * 0.5;
  const c = document.createElement("canvas");
  c.width = W * dpr; c.height = Math.ceil((l.cap + padY * 2) * dpr);
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  const other = l.spec.ink === "soot" ? "rust" : "soot";
  const base = l.cap + padY;
  const draw = (rgb, a, dx, dy) => {
    g.save();
    g.translate(W / 2 + dx, base + dy);
    g.scale(l.sx, 1);
    g.font = l.spec.face.replace("{s}", l.size);
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.fillStyle = `rgba(${rgb.join(",")},${a})`;
    g.fillText(l.spec.text, 0, 0);
    g.restore();
  };
  // second forme, out of register
  draw(INK[other], 0.55 * p.ghost, p.dx, p.dy);
  // key forme
  g.globalCompositeOperation = "multiply";
  draw(INK[l.spec.ink], p.density, 0, 0);
  // the block's grain lifts ink off the paper
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-out";
  g.globalAlpha = p.grain;
  g.drawImage(grain, p.gx * (grain.width - c.width), p.gy * (grain.height - c.height), c.width, c.height, 0, 0, c.width, c.height);
  // a dry edge where the roller ran light
  const fade = g.createLinearGradient(0, 0, c.width, 0);
  const side = p.dry < 0.5 ? 0 : 1;
  fade.addColorStop(side, `rgba(0,0,0,${0.35 * p.dryAmt})`);
  fade.addColorStop(1 - side, "rgba(0,0,0,0)");
  g.globalAlpha = 1;
  g.fillStyle = fade;
  g.fillRect(0, 0, c.width, c.height);
  return { c, p, top: l.y - padY };
}

function pull(clean) {
  const a = rand() * Math.PI * 2;
  const off = clean ? 0.6 + rand() * 0.6 : 3 + rand() * 6;
  return {
    dx: Math.cos(a) * off,
    dy: Math.sin(a) * off * 0.6,
    ghost: clean ? 0.35 : 0.85 + rand() * 0.15,
    density: clean ? 0.96 : 0.86 + rand() * 0.14,
    grain: clean ? 0.35 : 0.55 + rand() * 0.4,
    gx: rand(), gy: rand(),
    dry: rand(), dryAmt: clean ? 0 : rand(),
  };
}

function ink(l, now, clean = false, delay = 0) {
  if (l.next) return;
  l.next = impression(l, pull(clean));
  l.t0 = now + delay;
  l.dur = 520 + l.width * 0.35;
}

/* ---------- frame ---------- */

function frame(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(paper, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  for (const l of lines) {
    if (l.next && now >= l.t0) {
      const t = clamp((now - l.t0) / l.dur, 0, 1);
      const x = easeOut(t) * W * dpr;
      if (l.cur) {
        ctx.drawImage(l.cur.c, x, 0, l.cur.c.width - x, l.cur.c.height, x, l.cur.top * dpr, l.cur.c.width - x, l.cur.c.height);
      }
      if (x > 0) ctx.drawImage(l.next.c, 0, 0, x, l.next.c.height, 0, l.next.top * dpr, x, l.next.c.height);
      // the roller
      if (t < 1) {
        ctx.globalCompositeOperation = "source-over";
        const top = (l.y - l.cap * 0.3) * dpr, hh = l.cap * 1.6 * dpr, rw = Math.max(10, l.cap * 0.22) * dpr;
        const grd = ctx.createLinearGradient(x - rw, 0, x + rw * 0.4, 0);
        grd.addColorStop(0, "rgba(30,25,21,0)");
        grd.addColorStop(0.6, "rgba(30,25,21,0.82)");
        grd.addColorStop(0.8, "rgba(120,100,84,0.9)");
        grd.addColorStop(1, "rgba(30,25,21,0.9)");
        ctx.fillStyle = grd;
        ctx.fillRect(x - rw, top, rw * 1.4, hh);
        ctx.globalCompositeOperation = "multiply";
      } else {
        l.cur = l.next;
        l.next = null;
      }
    } else if (l.cur) {
      ctx.drawImage(l.cur.c, 0, l.cur.top * dpr);
    }
  }
  ctx.globalCompositeOperation = "source-over";
  requestAnimationFrame(frame);
}

/* ---------- input ---------- */

function lineAt(clientY) {
  const r = canvas.getBoundingClientRect();
  const y = clientY - r.top;
  let best = null, bd = Infinity;
  for (const l of lines) {
    const mid = l.y + l.cap / 2;
    const d = Math.abs(y - mid) - l.cap / 2;
    if (d < bd) { bd = d; best = l; }
  }
  return bd < H * 0.03 ? best : null;
}

let hovered = null;
canvas.addEventListener("pointermove", (e) => {
  const l = lineAt(e.clientY);
  if (l && l !== hovered) ink(l, performance.now());
  hovered = l;
});
canvas.addEventListener("pointerleave", () => (hovered = null));
canvas.addEventListener("pointerdown", (e) => {
  const l = lineAt(e.clientY);
  if (l) ink(l, performance.now());
});

function run(clean) {
  const now = performance.now();
  lines.forEach((l, i) => {
    l.next = null;
    ink(l, now, clean, i * 260);
  });
}
document.getElementById("reprint").addEventListener("click", () => run(false));
document.getElementById("clean").addEventListener("click", () => run(true));

let rt;
addEventListener("resize", () => {
  clearTimeout(rt);
  rt = setTimeout(layout, 120);
});

await document.fonts.load("100px Rye");
await Promise.all([700, 800, 900].map((w) => document.fonts.load(`${w} 100px Overpass`)));
layout();
run(true);
requestAnimationFrame(frame);
