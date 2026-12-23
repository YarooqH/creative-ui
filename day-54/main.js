// Flip Dive: the Day 50 flipbook engine with the Day 52 dive inside it.
// Every page is a pencil frame of a diver heading down. Each page is ten
// metres deeper than the last, so the paper itself darkens frame by frame,
// the pencil turns to chalk once the page is dark, and the diver's lamp
// switches on to find the glowing things below. The curl, drag, momentum
// and Flip tween are carried over from the flipbook.

const cv = document.getElementById("book");
const g = cv.getContext("2d");
const flipBtn = document.getElementById("flip");
const hint = document.getElementById("hint");
const depthOut = document.getElementById("depth");

const CW = 980, CH = 560;
const PX = 180, PY = 66, W = 620, H = 420;
const FRAMES = 72, SCENE = 12, MPF = 10, PXM = 5;   // metres per frame, page px per metre
const SEABED = 722;
const ORANGE = "#f26b21", KELP = "#3f7a4a";
const GRAPH = "#13233f";      // the binding
let BACK = "#d9e3cc";

let dpr = 1;
function resize() {
  const r = cv.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2) * (r.width / CW);
  cv.width = Math.round(CW * dpr);
  cv.height = Math.round(CH * dpr);
}

function rng(seed) {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function ramp(stops, d) {
  if (d <= stops[0][0]) return hex(stops[0][1]);
  for (let i = 1; i < stops.length; i++) if (d <= stops[i][0]) {
    const [d0, a] = stops[i - 1], [d1, b] = stops[i], k = (d - d0) / (d1 - d0);
    const A = hex(a), B = hex(b);
    return A.map((v, j) => Math.round(v + (B[j] - v) * k));
  }
  return hex(stops[stops.length - 1][1]);
}
const PAPER = [[0, "#e6eed6"], [120, "#b9d1ad"], [260, "#5f8a73"], [400, "#24435a"], [560, "#0f1f3d"], [722, "#070e1f"]];
const css = (c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

/* ---------- paper fibres, made once (transparent, laid over the page colour) ---------- */
const fibre = document.createElement("canvas");
fibre.width = W; fibre.height = H;
{
  const f = fibre.getContext("2d"), r = rng(7);
  for (let i = 0; i < 900; i++) {
    f.strokeStyle = `rgba(255, 255, 255, ${0.03 + r() * 0.05})`;
    f.lineWidth = 0.6;
    const x = r() * W, y = r() * H, a = r() * Math.PI;
    f.beginPath(); f.moveTo(x, y); f.lineTo(x + Math.cos(a) * (4 + r() * 10), y + Math.sin(a) * (4 + r() * 10)); f.stroke();
  }
}

/* ---------- pencil primitives (from the flipbook) ---------- */
let INK = "#2b2f2a";
function pencil(ctx, pts, r, color = INK, width = 1.6, closed = false) {
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = pass ? 0.35 : 0.85;
    ctx.lineWidth = pass ? width * 0.7 : width;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    const list = closed ? [...pts, pts[0]] : pts;
    for (let i = 0; i < list.length; i++) {
      const [x, y] = list[i];
      const j = pass ? 1.3 : 0.7;
      const px = x + (r() - 0.5) * j, py = y + (r() - 0.5) * j;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function line(ctx, x1, y1, x2, y2, r, color = INK, w = 1.4) {
  const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 14));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
  pencil(ctx, pts, r, color, w);
}
function circle(ctx, cx, cy, rad, r, color = INK, w = 1.4) {
  const pts = [], n = 18, start = r() * 6.28, over = 0.25 + r() * 0.3;
  for (let i = 0; i <= n; i++) {
    const a = start + (i / n) * (Math.PI * 2 + over);
    const rr = rad * (1 + (r() - 0.5) * 0.06);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  pencil(ctx, pts, r, color, w);
}
function glow(ctx, x, y, rad, a = 1, col = "233, 255, 244") {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, rad);
  gr.addColorStop(0, `rgba(${col}, ${0.95 * a})`); gr.addColorStop(0.3, `rgba(${col}, ${0.35 * a})`); gr.addColorStop(1, `rgba(${col}, 0)`);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
}

/* ---------- the diver ---------- */
function diver(ctx, x, y, f, r, lamp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.95 + Math.sin(f * 0.35) * 0.06);   // head down and to the right
  // lamp beam first, so the diver sits on top of it
  if (lamp > 0) {
    const bm = ctx.createLinearGradient(30, 0, 300, 0);
    bm.addColorStop(0, `rgba(255, 214, 160, ${0.5 * lamp})`); bm.addColorStop(1, "rgba(255, 214, 160, 0)");
    ctx.fillStyle = bm;
    ctx.beginPath(); ctx.moveTo(34, -6); ctx.lineTo(300, -95); ctx.quadraticCurveTo(330, 0, 300, 95); ctx.lineTo(34, 6); ctx.closePath(); ctx.fill();
  }
  // tank
  ctx.fillStyle = "#8a9aa8";
  ctx.beginPath(); ctx.roundRect(-30, -22, 44, 11, 5); ctx.fill();
  pencil(ctx, [[-30, -22], [14, -22], [14, -11], [-30, -11]], r, INK, 1.4, true);
  // body
  ctx.fillStyle = ORANGE;
  ctx.beginPath(); ctx.ellipse(-4, 0, 30, 12, 0, 0, 7); ctx.fill();
  pencil(ctx, [[-34, 0], [-28, -10], [-4, -13], [22, -10], [28, 0], [22, 10], [-4, 13], [-28, 10]], r, INK, 1.6, true);
  // legs and flippers, kicking
  const k1 = Math.sin(f * 1.6) * 0.5, k2 = -k1;
  for (const [k, oy] of [[k1, -4], [k2, 5]]) {
    const kx = -50, ky = oy + Math.sin(k) * 10, fx = -70, fy = oy + Math.sin(k) * 20;
    pencil(ctx, [[-30, oy], [kx, ky], [fx, fy]], r, INK, 2.4);
    ctx.fillStyle = KELP;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx - 22, fy - 8 + k * 8); ctx.lineTo(fx - 22, fy + 8 + k * 8); ctx.closePath(); ctx.fill();
  }
  // arms reaching ahead
  const a = Math.cos(f * 0.8) * 4;
  pencil(ctx, [[10, -8], [30, -14 + a], [44, -10 + a]], r, INK, 2);
  pencil(ctx, [[10, 8], [30, 14 - a], [44, 10 - a]], r, INK, 2);
  // helmet with a round window and the lamp
  ctx.fillStyle = "#f6f1e4";
  ctx.beginPath(); ctx.arc(34, 0, 13, 0, 7); ctx.fill();
  circle(ctx, 34, 0, 13, r, INK, 1.8);
  ctx.fillStyle = "#233c5a"; ctx.beginPath(); ctx.arc(37, 2, 6.5, 0, 7); ctx.fill();
  ctx.fillStyle = ORANGE; ctx.beginPath(); ctx.arc(36, -12, 3.6, 0, 7); ctx.fill();
  ctx.restore();
  if (lamp > 0) {
    const c = Math.cos(0.95), s = Math.sin(0.95);
    glow(ctx, x + 36 * c + 12 * s, y + 36 * s - 12 * c, 18, lamp, "255, 214, 160");
  }
}

/* ---------- one frame of the book ---------- */
const frameCache = new Map();
function drawFrame(f) {
  f = ((f % FRAMES) + FRAMES) % FRAMES;
  if (frameCache.has(f)) return frameCache.get(f);
  const c = document.createElement("canvas");
  c.width = W * 2; c.height = H * 2;
  const ctx = c.getContext("2d");
  ctx.scale(2, 2);
  const d = f * MPF;
  const paper = ramp(PAPER, d);
  ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H);
  ctx.drawImage(fibre, 0, 0);
  const dark = smooth(240, 420, d);
  const inkC = [0, 1, 2].map((i) => Math.round([43, 47, 42][i] + ([214, 232, 224][i] - [43, 47, 42][i]) * dark));
  INK = css(inkC);
  const r = rng(f * 31 + 5);
  const DIVE = 6;                                  // the diver sits a little below the page's depth
  const Y = (m) => 150 + (m - d - DIVE) * PXM + 20;  // page y of a depth in metres

  // the surface and sun on the first pages
  const sy = Y(0);
  if (sy > -20) {
    ctx.fillStyle = "#f4f6ea"; ctx.fillRect(0, 0, W, Math.max(0, sy));
    const wv = [];
    for (let x = 0; x <= W; x += 20) wv.push([x, sy + Math.sin(x * 0.04 + f) * 4]);
    pencil(ctx, wv, r, INK, 1.8);
    // a little boat
    pencil(ctx, [[400, sy - 4], [520, sy - 4], [500, sy + 14], [418, sy + 14]], r, INK, 1.8, true);
    line(ctx, 460, sy - 4, 460, sy - 60, r, INK, 1.6);
    pencil(ctx, [[462, sy - 58], [500, sy - 12], [462, sy - 12]], r, ORANGE, 1.8, true);
    for (let i = 0; i < 7; i++) { const x = 40 + i * 90 + (f * 7) % 30; line(ctx, x, sy + 10, x + 50, sy + 150, r, css(inkC, 0.35), 1); }
  }
  // fish school in the bright water
  for (let i = 0; i < 9; i++) {
    const fy = Y(45 + (i % 3) * 6 + Math.floor(i / 3) * 3);
    if (fy < -20 || fy > H + 20) continue;
    const fx = ((i * 83 + f * 26) % (W + 80)) - 40;
    pencil(ctx, [[fx, fy], [fx + 12, fy - 5], [fx + 22, fy], [fx + 12, fy + 5], [fx, fy], [fx - 8, fy - 5], [fx - 8, fy + 5], [fx, fy]], r, INK, 1.2);
  }
  // a kelp forest on a rock shelf
  const shelf = Y(130);
  if (shelf > -260 && shelf < H + 40) {
    pencil(ctx, [[-10, shelf + 10], [60, shelf - 6], [150, shelf + 4], [190, shelf + 40], [-10, shelf + 60]], r, INK, 1.8, true);
    pencil(ctx, [[W + 10, shelf + 30], [W - 70, shelf + 18], [W - 120, shelf + 46], [W + 10, shelf + 80]], r, INK, 1.8, true);
    for (const [x0, base, hgt] of [[40, shelf - 2, 240], [90, shelf, 300], [140, shelf + 2, 210], [W - 90, shelf + 22, 260], [W - 40, shelf + 26, 180]]) {
      const pts = [];
      for (let s = 0; s <= 12; s++) pts.push([x0 + Math.sin(s * 0.6 + f * 0.5) * (4 + s * 1.2), base - (s / 12) * hgt]);
      pencil(ctx, pts, r, KELP, 3);
      for (let s = 2; s <= 12; s += 2) {
        const [lx, ly] = pts[s], side = s % 4 ? 1 : -1;
        pencil(ctx, [[lx, ly], [lx + side * 16, ly - 10], [lx + side * 22, ly - 4]], r, KELP, 2.2);
      }
    }
  }
  // depth marks on the left edge every 50 m
  for (let m = 50; m < SEABED; m += 50) {
    const y = Y(m);
    if (y < 0 || y > H) continue;
    line(ctx, 14, y, 30, y, r, css(inkC, 0.5), 1.2);
    ctx.font = '600 12px "Wix Madefor Text"'; ctx.fillStyle = css(inkC, 0.6); ctx.textAlign = "left";
    ctx.fillText(`${m}`, 36, y + 4);
  }
  // marine snow once it gets dim
  if (d > 150) for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H; ctx.fillStyle = css(inkC, 0.25 + r() * 0.3); ctx.beginPath(); ctx.arc(x, y, 0.8 + r() * 1.2, 0, 7); ctx.fill(); }

  // creatures below the light
  const T = f * 0.5;
  { // a jelly
    const y = Y(230), x = 470 + Math.sin(T) * 10;
    if (y > -80 && y < H + 120) {
      const p = Math.sin(f * 0.9) * 4;
      pencil(ctx, [[x - 30 - p, y], [x - 22, y - 22 + p], [x, y - 28 + p], [x + 22, y - 22 + p], [x + 30 + p, y], [x - 30 - p, y]], r, INK, 1.6);
      for (let k = 0; k < 6; k++) { const tx = x - 22 + k * 9; pencil(ctx, [[tx, y], [tx + Math.sin(f + k) * 5, y + 25], [tx - Math.sin(f + k) * 4, y + 50]], r, INK, 1); }
      for (let k = 0; k < 7; k++) glow(ctx, x - 26 + k * 8.7, y - 2, 8, 0.25 + dark * 0.5);
    }
  }
  for (const [m, x0, s] of [[340, 150, 1], [352, 210, 0.8], [366, 120, 0.9]]) { // lanternfish
    const y = Y(m), x = x0 + ((f * 9) % 80);
    if (y < -40 || y > H + 40) continue;
    pencil(ctx, [[x - 26 * s, y], [x, y - 9 * s], [x + 22 * s, y - 2 * s], [x + 22 * s, y + 3 * s], [x, y + 9 * s], [x - 26 * s, y], [x - 38 * s, y - 9 * s], [x - 38 * s, y + 9 * s], [x - 26 * s, y]], r, INK, 1.4);
    for (let k = 0; k < 5; k++) glow(ctx, x - 16 * s + k * 7 * s, y + 6 * s, 6, 0.5 + dark * 0.5);
  }
  { // a siphonophore chain
    const y0 = Y(455);
    if (y0 > -60 && y0 < H + 60) {
      const pts = [];
      for (let k = 0; k <= 30; k++) pts.push([60 + k * 17, y0 + Math.sin(k * 0.35 + f * 0.4) * 18]);
      pencil(ctx, pts, r, INK, 1.2);
      for (let k = 0; k <= 30; k += 2) glow(ctx, pts[k][0], pts[k][1] + 5, 9, 0.35 + 0.5 * ((Math.sin(f * 0.8 - k * 0.4) + 1) / 2));
    }
  }
  { // an anglerfish with its lure
    const y = Y(590), x = 440;
    if (y > -90 && y < H + 90) {
      pencil(ctx, [[x - 42, y], [x - 20, y - 30], [x + 20, y - 32], [x + 44, y - 8], [x + 30, y + 4], [x + 44, y + 16], [x + 10, y + 30], [x - 30, y + 24], [x - 42, y], [x - 64, y - 18], [x - 64, y + 18], [x - 42, y]], r, INK, 1.8);
      for (let k = 0; k < 6; k++) line(ctx, x + 24 + k * 3, y - 2, x + 26 + k * 3, y + 8, r, INK, 1);
      circle(ctx, x + 14, y - 16, 4, r, INK, 1.4);
      pencil(ctx, [[x - 4, y - 30], [x + 20, y - 70], [x + 58, y - 56]], r, INK, 1.4);
      glow(ctx, x + 60, y - 52, 26, 1, "255, 214, 160");
      ctx.fillStyle = "#fff4dc"; ctx.beginPath(); ctx.arc(x + 60, y - 52, 3.5, 0, 7); ctx.fill();
    }
  }
  { // the seabed
    const y = Y(SEABED);
    if (y < H + 20) {
      const pts = [];
      for (let x = 0; x <= W; x += 20) pts.push([x, y + Math.sin(x * 0.02) * 8]);
      pencil(ctx, pts, r, INK, 2);
      for (let i = 0; i < 14; i++) { const x = 20 + i * 44, yy = y + 16 + (i % 3) * 10; line(ctx, x, yy, x + 14, yy, r, css(inkC, 0.6), 1); }
      circle(ctx, 140, y - 8, 12, r, INK, 1.6); circle(ctx, 162, y - 5, 8, r, INK, 1.4);
      line(ctx, 520, y, 520, y - 70, r, INK, 1.8);
      pencil(ctx, [[522, y - 68], [560, y - 58], [522, y - 46]], r, ORANGE, 2, true);
    }
  }

  // bubbles from earlier pages, rising past the diver
  const dx = 250 + Math.sin(f * 0.22) * 60, dy = Y(d + DIVE);
  for (let k = 1; k <= 5; k++) {
    const bx = 250 + Math.sin((f - k) * 0.22) * 60 + 30 + Math.sin(k * 2 + f) * 6;
    const by = dy - 30 - k * (MPF * PXM * 0.9 + 12);
    if (by > -10) circle(ctx, bx, by, 3 + k * 0.8, r, INK, 1.2);
  }
  diver(ctx, dx, dy, f, r, smooth(200, 320, d));

  // depth in orange where the page number used to be
  ctx.font = '800 26px "Grandstander"';
  const label = `${d} m`, lw = ctx.measureText(label).width;
  ctx.fillStyle = "rgba(15, 31, 61, 0.88)";
  ctx.beginPath(); ctx.roundRect(W - 34 - lw, H - 52, lw + 28, 40, 20); ctx.fill();
  ctx.fillStyle = ORANGE; ctx.textAlign = "right";
  ctx.fillText(label, W - 20, H - 23);
  frameCache.set(f, c);
  return c;
}
const backFor = (f) => { const p = ramp(PAPER, (((f % FRAMES) + FRAMES) % FRAMES) * MPF); return css(p.map((v) => Math.round(v * 0.86 + 20))); };

/* ---------- state ---------- */
let pos = 0;           // fractional page position; the integer part is the top page
let vel = 0;           // pages per second after a release
let dragging = false, last = null, hover = 0, hoverT = 0, tween = null, lastMoveT = 0;
const STEP = 34;       // px of drag per page

function toLocal(e) {
  const r = cv.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * CW, ((e.clientY - r.top) / r.height) * CH];
}
cv.addEventListener("pointerdown", (e) => {
  const [x, y] = toLocal(e);
  if (x < PX + W * 0.35 || y < PY) return;
  dragging = true; tween = null; vel = 0;
  last = [x, y, performance.now()];
  cv.setPointerCapture(e.pointerId);
  cv.classList.add("drag");
  hint.style.opacity = "0";
});
cv.addEventListener("pointermove", (e) => {
  const [x, y] = toLocal(e);
  if (!dragging) {
    hoverT = x > PX + W - 130 && y > PY + H - 130 && x < PX + W + 10 && y < PY + H + 10 ? 1 : 0;
    return;
  }
  const now = performance.now();
  const d = (last[0] - x) + (last[1] - y) * 0.6;
  pos += d / STEP;
  const dt = Math.max(0.008, (now - last[2]) / 1000);
  vel = vel * 0.6 + (d / STEP / dt) * 0.4;
  last = [x, y, now];
  lastMoveT = now;
});
const release = () => {
  if (!dragging) return;
  dragging = false;
  cv.classList.remove("drag");
  if (performance.now() - lastMoveT > 120) vel = 0;
  vel = Math.max(-40, Math.min(40, vel));
};
cv.addEventListener("pointerup", release);
cv.addEventListener("pointercancel", release);
cv.addEventListener("pointerleave", () => { hoverT = 0; });
flipBtn.addEventListener("click", () => {
  const from = pos, to = (Math.floor(pos / SCENE + 1e-6) + 1) * SCENE;
  tween = { from, to, t0: performance.now(), dur: 1900 };
  vel = 0;
  hint.style.opacity = "0";
});

/* ---------- render ---------- */
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function render() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, CW, CH);
  const top = Math.floor(pos), c = pos - top;

  // the stack under the page: a few page edges and a shadow
  g.fillStyle = "rgba(2, 8, 20, 0.45)";
  g.beginPath(); g.roundRect(PX + 10, PY + 14, W, H, 6); g.fill();
  for (let i = 4; i >= 1; i--) {
    g.fillStyle = i % 2 ? "#c9d6bc" : "#a9bba0";
    g.fillRect(PX + i * 1.5, PY + i * 2.2, W, H);
  }
  // the next page, waiting underneath
  g.drawImage(drawFrame(top + 1), PX, PY, W, H);

  // curl: the corner travels toward the binding and up a little
  const e = c < 0.001 ? hover * 0.06 : ease(Math.min(1, c));
  const C = [PX + W, PY + H];
  const P = [C[0] - e * 2 * W, C[1] - Math.sin(Math.min(1, e) * Math.PI) * H * 0.42 - e * 6];
  const dx = C[0] - P[0], dy = C[1] - P[1], len = Math.hypot(dx, dy);
  if (len < 0.5) {
    g.drawImage(drawFrame(top), PX, PY, W, H);
  } else {
    const n = [dx / len, dy / len], M = [(C[0] + P[0]) / 2, (C[1] + P[1]) / 2];
    const half = (sign) => {
      // a big quad covering the half plane on one side of the fold
      const t = [-n[1], n[0]], B = 3000;
      const a = [M[0] + t[0] * B, M[1] + t[1] * B], b = [M[0] - t[0] * B, M[1] - t[1] * B];
      g.beginPath();
      g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
      g.lineTo(b[0] + n[0] * B * sign, b[1] + n[1] * B * sign); g.lineTo(a[0] + n[0] * B * sign, a[1] + n[1] * B * sign);
      g.closePath();
    };
    // the part of the top page still lying flat
    g.save(); half(-1); g.clip();
    g.drawImage(drawFrame(top), PX, PY, W, H);
    g.restore();
    // a soft shadow the flap throws on the page beneath
    g.save(); half(1); g.clip();
    const sh = g.createLinearGradient(M[0], M[1], M[0] + n[0] * 60, M[1] + n[1] * 60);
    sh.addColorStop(0, "rgba(40, 24, 8, 0.32)"); sh.addColorStop(1, "rgba(40, 24, 8, 0)");
    g.fillStyle = sh; g.fillRect(PX, PY, W, H);
    g.restore();
    // the flap: the corner region reflected across the fold, showing the page's back
    const k = n[0] * M[0] + n[1] * M[1];
    g.save();
    g.globalAlpha = 1 - Math.max(0, (e - 0.78) / 0.22);
    g.setTransform(dpr * (1 - 2 * n[0] * n[0]), dpr * (-2 * n[0] * n[1]), dpr * (-2 * n[0] * n[1]), dpr * (1 - 2 * n[1] * n[1]), dpr * 2 * n[0] * k, dpr * 2 * n[1] * k);
    half(1); g.clip();
    g.beginPath(); g.rect(PX, PY, W, H); g.clip();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.beginPath(); g.rect(PX - 10, 0, CW, CH); g.clip();
    g.setTransform(dpr * (1 - 2 * n[0] * n[0]), dpr * (-2 * n[0] * n[1]), dpr * (-2 * n[0] * n[1]), dpr * (1 - 2 * n[1] * n[1]), dpr * 2 * n[0] * k, dpr * 2 * n[1] * k);
    g.fillStyle = backFor(top); g.fillRect(PX, PY, W, H);
    // a faint show-through of the drawing on the back
    g.globalAlpha *= 0.12;
    g.save(); g.translate(PX * 2 + W, 0); g.scale(-1, 1); g.drawImage(drawFrame(top), PX, PY, W, H); g.restore();
    g.globalAlpha = 1 - Math.max(0, (e - 0.78) / 0.22);
    const lg = g.createLinearGradient(M[0], M[1], M[0] + n[0] * 90, M[1] + n[1] * 90);
    lg.addColorStop(0, "rgba(255, 248, 230, 0.55)"); lg.addColorStop(0.4, "rgba(255, 248, 230, 0)"); lg.addColorStop(1, "rgba(60, 38, 14, 0.18)");
    g.fillStyle = lg; g.fillRect(PX - W, PY - H, W * 3, H * 3);
    g.restore();
  }
  depthOut.textContent = `${(((top % FRAMES) + FRAMES) % FRAMES) * MPF} m`;
  // the binding: a navy clip down the left edge
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = GRAPH;
  g.beginPath(); g.roundRect(PX - 14, PY - 6, 24, H + 12, 6); g.fill();
  g.fillStyle = "#3a5a7e";
  for (let y = PY + 18; y < PY + H; y += 34) { g.beginPath(); g.arc(PX - 2, y, 3.5, 0, 7); g.fill(); }
}

let prev = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  hover += (hoverT - hover) * (1 - Math.exp(-dt * 10));
  if (tween) {
    const k = Math.min(1, (now - tween.t0) / tween.dur);
    pos = tween.from + (tween.to - tween.from) * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    if (k >= 1) { pos = tween.to; tween = null; }
  } else if (!dragging) {
    if (Math.abs(vel) > 1.2) {
      pos += vel * dt;
      vel *= Math.exp(-dt * 2.2);
    } else {
      vel = 0;
      // settle: finish a half-turned page, or let it fall back
      const target = pos - Math.floor(pos) > 0.5 ? Math.ceil(pos) : Math.floor(pos);
      pos += (target - pos) * (1 - Math.exp(-dt * 9));
      if (Math.abs(target - pos) < 0.002) pos = target;
    }
  }
  if (pos < 0) pos += FRAMES;
  if (pos >= FRAMES * 4) pos -= FRAMES * 3;
  render();
  requestAnimationFrame(tick);
}

document.fonts.ready.then(() => {
  resize();
  addEventListener("resize", () => { resize(); });
  for (let f = 0; f < 4; f++) drawFrame(f);
  requestAnimationFrame(tick);
});
