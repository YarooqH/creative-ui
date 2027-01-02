// Flipbook Corner: a pencil flipbook drawn entirely in script.
// Every frame is drawn on demand with seeded, jittery pencil lines, so the
// lines "boil" from page to page like real hand-drawn frames. Dragging the
// corner turns pages: the top page curls along a fold line (the corner is
// reflected across the perpendicular bisector of corner and pointer), and
// a quick drag keeps flipping with momentum. The runner crosses each page
// and carries on into the next scene.

const cv = document.getElementById("book");
const g = cv.getContext("2d");
const flipBtn = document.getElementById("flip");
const hint = document.getElementById("hint");

const CW = 980, CH = 560;            // canvas logical size
const PX = 180, PY = 66, W = 620, H = 420; // the pad's page rectangle
const SCENE = 24, SCENES = 3, FRAMES = SCENE * SCENES;
const GRAPH = "#33312e", RED = "#c4362b";
const PAGE = "#efe0c2", BACK = "#e0caa2";

let dpr = 1;
function resize() {
  const r = cv.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2) * (r.width / CW);
  cv.width = Math.round(CW * dpr);
  cv.height = Math.round(CH * dpr);
}

/* ---------- seeded randomness ---------- */
function rng(seed) {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/* ---------- paper texture, made once ---------- */
const fibre = document.createElement("canvas");
fibre.width = W; fibre.height = H;
{
  const f = fibre.getContext("2d"), r = rng(7);
  f.fillStyle = PAGE; f.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    f.strokeStyle = `rgba(120, 86, 40, ${0.04 + r() * 0.06})`;
    f.lineWidth = 0.6;
    const x = r() * W, y = r() * H, a = r() * Math.PI;
    f.beginPath(); f.moveTo(x, y); f.lineTo(x + Math.cos(a) * (4 + r() * 10), y + Math.sin(a) * (4 + r() * 10)); f.stroke();
  }
}

/* ---------- pencil primitives ---------- */
function pencil(ctx, pts, r, color = GRAPH, width = 1.6, closed = false) {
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
function line(ctx, x1, y1, x2, y2, r, color, w) {
  const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 14));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
  pencil(ctx, pts, r, color, w);
}
function circle(ctx, cx, cy, rad, r, color, w) {
  const pts = [], n = 18, start = r() * 6.28, over = 0.25 + r() * 0.3;
  for (let i = 0; i <= n; i++) {
    const a = start + (i / n) * (Math.PI * 2 + over);
    const rr = rad * (1 + (r() - 0.5) * 0.06);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  pencil(ctx, pts, r, color, w);
}
function hatch(ctx, x0, y0, x1, y1, gap, r, color = GRAPH) {
  for (let x = x0; x < x1; x += gap) line(ctx, x, y1, x + gap * 1.6, y0, r, color, 1);
}

/* ---------- the world: ground height for each scene ---------- */
function groundY(scene, x) {
  if (scene === 2) {
    if (x < 170) return 330;
    if (x < 470) return 330 - ((x - 170) / 300) * 110;
    return 220;
  }
  return 330;
}

/* ---------- the runner ---------- */
function runner(ctx, x, y, phase, r, air) {
  // y is the feet line
  const lift = air ? 0 : Math.abs(Math.sin(phase)) * 4;
  const by = y - 46 - lift;
  // legs
  const legA = air ? 0.9 : Math.sin(phase) * 0.8, legB = air ? -0.5 : -Math.sin(phase) * 0.8;
  for (const a of [legA, legB]) {
    const kx = x + Math.sin(a) * 12, ky = by + 30;
    const fx = kx + Math.sin(a - 0.5) * 12, fy = by + 44 + (air ? -6 : 0);
    pencil(ctx, [[x, by + 18], [kx, ky], [fx, Math.min(fy, y - lift)]], r, GRAPH, 2);
  }
  // body
  circle(ctx, x, by, 19, r, GRAPH, 2);
  // eye and a determined brow
  ctx.fillStyle = GRAPH;
  ctx.beginPath(); ctx.arc(x + 8, by - 4, 2.4, 0, 7); ctx.fill();
  line(ctx, x + 3, by - 11, x + 13, by - 9, r, GRAPH, 1.4);
  // arm
  const arm = air ? -1.2 : Math.cos(phase) * 0.9;
  pencil(ctx, [[x - 2, by + 4], [x + Math.sin(arm) * 14, by + 12], [x + Math.sin(arm) * 20, by + 6]], r, GRAPH, 1.8);
  // red scarf trailing behind
  const tail = [];
  for (let i = 0; i <= 5; i++) tail.push([x - 12 - i * 7, by + 6 - i * 1.5 + Math.sin(phase * 1.5 + i) * 3]);
  pencil(ctx, [[x - 14, by + 8], [x + 10, by + 10]], r, RED, 3.2);
  pencil(ctx, tail, r, RED, 3);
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
  ctx.drawImage(fibre, 0, 0);
  const r = rng(f * 31 + 5);
  const scene = Math.floor(f / SCENE), k = f % SCENE, t = k / (SCENE - 1);

  // ground
  const gpts = [];
  for (let x = 0; x <= W; x += 20) gpts.push([x, groundY(scene, x)]);
  pencil(ctx, gpts, r, GRAPH, 1.8);
  if (scene === 2) hatch(ctx, 480, 222, W, 260, 9, r);
  for (let i = 0; i < 9; i++) { const x = 20 + i * 70 + r() * 20, y = groundY(scene, x) + 12 + r() * 30; line(ctx, x, y, x + 12 + r() * 10, y, r, GRAPH, 1); }

  // set pieces
  if (scene === 0) { // a sun to run under, and a tuft
    circle(ctx, 500, 90, 26, r, RED, 1.8);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + k * 0.08; line(ctx, 500 + Math.cos(a) * 36, 90 + Math.sin(a) * 36, 500 + Math.cos(a) * 46, 90 + Math.sin(a) * 46, r, RED, 1.4); }
    pencil(ctx, [[120, 330], [126, 312], [130, 330], [136, 314], [140, 330]], r, GRAPH, 1.4);
  }
  if (scene === 1) { // a puddle to clear
    pencil(ctx, [[262, 334], [290, 342], [330, 343], [356, 336], [330, 330], [290, 330], [262, 334]], r, RED, 1.8);
    line(ctx, 285, 337, 320, 337, r, RED, 1);
    circle(ctx, 120, 110, 14, r, GRAPH, 1.2); circle(ctx, 140, 104, 18, r, GRAPH, 1.2); circle(ctx, 162, 112, 13, r, GRAPH, 1.2);
  }
  if (scene === 2) { // a flag at the top of the hill
    line(ctx, 560, 220, 560, 150, r, GRAPH, 1.8);
    pencil(ctx, [[560, 152], [596, 162 + Math.sin(k * 0.7) * 3], [560, 174]], r, RED, 1.8, true);
  }

  // the runner's path through this page
  let x = -30 + t * (W + 60), y = groundY(scene, x), air = false;
  if (scene === 1 && x > 220 && x < 400) { const u = (x - 220) / 180; y -= Math.sin(u * Math.PI) * 78; air = true; }
  if (scene === 2 && x > 560) { const u = (x - 560) / 90; y -= u * 40; air = true; }
  const phase = k * 1.05;
  runner(ctx, x, y, phase, r, air);
  // dust puffs where a foot lands
  if (!air && k % 2 === 0) for (let i = 0; i < 3; i++) circle(ctx, x - 22 - i * 9, y - 4 - i * 3, 3 + i * 1.5, r, GRAPH, 1);
  // speed lines
  for (let i = 0; i < 3; i++) line(ctx, x - 60 - i * 6, y - 60 + i * 12, x - 34 - i * 6, y - 60 + i * 12, r, GRAPH, 1);

  // the page number, in red pencil
  ctx.font = '700 26px "Gaegu"';
  ctx.fillStyle = RED;
  ctx.textAlign = "right";
  ctx.fillText(String(f + 1), W - 18, H - 16);
  frameCache.set(f, c);
  return c;
}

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
  g.fillStyle = "rgba(60, 38, 14, 0.28)";
  g.beginPath(); g.roundRect(PX + 10, PY + 14, W, H, 6); g.fill();
  for (let i = 4; i >= 1; i--) {
    g.fillStyle = i % 2 ? "#e5d2ae" : "#d9c39b";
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
    g.fillStyle = BACK; g.fillRect(PX, PY, W, H);
    // a faint show-through of the drawing on the back
    g.globalAlpha *= 0.12;
    g.save(); g.translate(PX * 2 + W, 0); g.scale(-1, 1); g.drawImage(drawFrame(top), PX, PY, W, H); g.restore();
    g.globalAlpha = 1 - Math.max(0, (e - 0.78) / 0.22);
    const lg = g.createLinearGradient(M[0], M[1], M[0] + n[0] * 90, M[1] + n[1] * 90);
    lg.addColorStop(0, "rgba(255, 248, 230, 0.55)"); lg.addColorStop(0.4, "rgba(255, 248, 230, 0)"); lg.addColorStop(1, "rgba(60, 38, 14, 0.18)");
    g.fillStyle = lg; g.fillRect(PX - W, PY - H, W * 3, H * 3);
    g.restore();
  }
  // the binding: a graphite clip down the left edge
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = GRAPH;
  g.beginPath(); g.roundRect(PX - 14, PY - 6, 24, H + 12, 6); g.fill();
  g.fillStyle = "#5a554e";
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
