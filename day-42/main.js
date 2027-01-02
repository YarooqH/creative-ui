// Erase the Dark: a remix of Eraser Wipe and Pull-Chain Dark Mode. A dark room
// is sketched in pencil on a charcoal sheet. Rubbing erases the dark (Eraser
// Wipe's soft two-pass rubber, with chalk dust instead of crumbs) to show the
// room beneath. Once enough is cleared, the lamp's bead chain drops (Pull-Chain's
// verlet chain); tug it and the lamp comes on.

const room = document.getElementById("room");
const dark = document.getElementById("dark");
const fx = document.getElementById("fx");
const rctx = room.getContext("2d");
const dctx = dark.getContext("2d");
const fctx = fx.getContext("2d");
const pullBtn = document.getElementById("pull");
const hint = document.getElementById("hint");
const docEl = document.documentElement;

const CHALK = "236,232,222";
const AMBER = [242, 169, 59];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

let seed = 42;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const jit = (s) => (rand() - 0.5) * 2 * s;

let W = 0, H = 0, dpr = 1;
let strokes = [];
let lamp = null;
let litK = 0, lampOn = false;
let roomOff = null, roomOn = null;

/* ---------- the room, as hand-drawn strokes ---------- */

// Eraser Wipe's hand line: slight bow, wobble and overshoot.
function handLine(x1, y1, x2, y2, w = 1.5) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(6, Math.round(len / 7));
  const over = Math.min(6, len * 0.05);
  const ux = (x2 - x1) / (len || 1), uy = (y2 - y1) / (len || 1);
  const nx = -uy, ny = ux;
  const bow = jit(Math.min(4, len * 0.012));
  const a = { x: x1 - ux * over * rand(), y: y1 - uy * over * rand() };
  const b = { x: x2 + ux * over * rand(), y: y2 + uy * over * rand() };
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const off = Math.sin(t * Math.PI) * bow + jit(0.5);
    pts.push([a.x + (b.x - a.x) * t + nx * off, a.y + (b.y - a.y) * t + ny * off]);
  }
  return { pts, w };
}
function arc(cx, cy, rx, ry, a0, a1, w = 1.5) {
  const pts = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * (rx + jit(0.6)), cy + Math.sin(a) * (ry + jit(0.6))]);
  }
  return { pts, w };
}
const rect = (x, y, w, h) => [handLine(x, y, x + w, y), handLine(x + w, y, x + w, y + h), handLine(x + w, y + h, x, y + h), handLine(x, y + h, x, y)];

function buildRoom() {
  seed = 42;
  const S = [];
  const X = (f) => f * W, Y = (f) => f * H;
  const floor = Y(0.8);
  // walls and floor
  S.push(handLine(X(0.02), floor, X(0.98), floor, 1.8));
  S.push(handLine(X(0.06), Y(0.04), X(0.06), floor));
  S.push(handLine(X(0.94), Y(0.04), X(0.94), floor));
  S.push(handLine(X(0.06), floor, X(0.0), Y(1.0)));
  S.push(handLine(X(0.94), floor, X(1.0), Y(1.0)));
  for (const f of [0.22, 0.4, 0.58, 0.76]) S.push(handLine(X(f), floor, X(lerp(0.5, f, 1.35)), Y(1.0), 1.1));
  S.push(handLine(X(0.06), Y(0.77), X(0.94), Y(0.77), 1.1));
  // window with a moon and curtains
  const wx = X(0.12), wy = Y(0.36), ww = X(0.17), wh = Y(0.26);
  S.push(...rect(wx, wy, ww, wh));
  S.push(handLine(wx + ww / 2, wy, wx + ww / 2, wy + wh, 1.2));
  S.push(handLine(wx, wy + wh / 2, wx + ww, wy + wh / 2, 1.2));
  S.push(handLine(wx - 10, wy + wh + 6, wx + ww + 10, wy + wh + 6));
  S.push(arc(wx + ww * 0.74, wy + wh * 0.25, ww * 0.08, ww * 0.08, 0, Math.PI * 2, 1.2));
  for (const side of [-1, 1]) {
    const cx = side < 0 ? wx - 6 : wx + ww + 6;
    const pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push([cx + side * (6 + Math.sin(t * 14) * 5 + t * 10), wy - 14 + t * (wh + 40)]); }
    S.push({ pts, w: 1.2 });
  }
  S.push(handLine(wx - 24, wy - 14, wx + ww + 24, wy - 14, 1.6));
  // table under the lamp
  const tx = X(0.48), tw = X(0.34), ty = Y(0.64);
  S.push(handLine(tx, ty, tx + tw, ty, 1.8));
  S.push(handLine(tx, ty + 12, tx + tw, ty + 12));
  S.push(handLine(tx, ty, tx, ty + 12)); S.push(handLine(tx + tw, ty, tx + tw, ty + 12));
  for (const lx of [tx + 16, tx + tw - 16]) { S.push(handLine(lx, ty + 12, lx, floor)); S.push(handLine(lx + 10, ty + 12, lx + 10, floor)); }
  // on the table: mug, books, an open sketchbook
  const mx = tx + tw * 0.16, mw = Math.min(34, W * 0.025), mh = mw * 1.2;
  S.push(...rect(mx, ty - mh, mw, mh));
  S.push(arc(mx + mw, ty - mh / 2, mw * 0.32, mh * 0.26, -Math.PI / 2, Math.PI / 2, 1.3));
  for (let i = 0; i < 3; i++) { const bw = tw * (0.22 - i * 0.02), bh = 10; S.push(...rect(tx + tw * 0.66 + i * 4, ty - bh * (i + 1), bw, bh)); }
  S.push(handLine(tx + tw * 0.32, ty - 4, tx + tw * 0.44, ty - 12));
  S.push(handLine(tx + tw * 0.44, ty - 12, tx + tw * 0.56, ty - 4));
  // chair
  const cx = X(0.36), cy = Y(0.69), cw = X(0.08);
  S.push(handLine(cx, cy, cx + cw, cy, 1.6));
  S.push(handLine(cx, cy, cx, floor)); S.push(handLine(cx + cw, cy, cx + cw, floor));
  S.push(handLine(cx, cy, cx - 6, Y(0.47))); S.push(handLine(cx + 10, cy, cx + 4, Y(0.47)));
  S.push(handLine(cx - 6, Y(0.49), cx + 4, Y(0.49))); S.push(handLine(cx - 4, Y(0.55), cx + 6, Y(0.55)));
  // shelf with books
  const sx = X(0.84), sy = Y(0.34);
  S.push(handLine(sx - 20, sy, X(0.94), sy, 1.6));
  let bx = sx - 12;
  for (let i = 0; i < 6; i++) { const bw = 7 + rand() * 6, bh = 26 + rand() * 18; S.push(...rect(bx, sy - bh, bw, bh)); bx += bw + 2; }
  // plant
  const px = X(0.89), pw = X(0.05);
  S.push(handLine(px, Y(0.71), px + pw, Y(0.71)));
  S.push(handLine(px, Y(0.71), px + pw * 0.12, floor)); S.push(handLine(px + pw, Y(0.71), px + pw * 0.88, floor));
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.42;
    S.push(arc(px + pw / 2 + Math.cos(a) * 18, Y(0.71) + Math.sin(a) * 30, 9, 24, a - 1.2, a + 1.8, 1.2));
  }
  // the lamp, hanging over the table
  const lx = X(0.65), lt = Y(0.3), sw = Math.max(70, X(0.11)), sh = Y(0.07);
  lamp = { x: lx, top: lt, sw, sh, bottom: lt + sh };
  S.push(handLine(lx, 0, lx, lt, 1.3));
  S.push(handLine(lx - sw * 0.12, lt, lx + sw * 0.12, lt, 1.6));
  S.push(handLine(lx - sw * 0.12, lt, lx - sw / 2, lt + sh, 1.6));
  S.push(handLine(lx + sw * 0.12, lt, lx + sw / 2, lt + sh, 1.6));
  S.push(handLine(lx - sw / 2, lt + sh, lx + sw / 2, lt + sh, 1.6));
  S.push(arc(lx, lt + sh + 4, sw * 0.13, sw * 0.1, 0, Math.PI, 1.3));
  strokes = S;
}

function drawStrokes(g, rgb, alpha, widthMul = 1) {
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const s of strokes) {
    for (const [dx, dy, a] of [[0, 0, alpha], [0.7, 0.5, alpha * 0.4]]) {
      g.strokeStyle = `rgba(${rgb},${a})`;
      g.lineWidth = s.w * widthMul;
      g.beginPath();
      g.moveTo(s.pts[0][0] + dx, s.pts[0][1] + dy);
      for (let i = 1; i < s.pts.length; i++) g.lineTo(s.pts[i][0] + dx, s.pts[i][1] + dy);
      g.stroke();
    }
  }
}

// The room beneath the dark, rendered once with the lamp off and once on.
function renderRoom(on) {
  const c = document.createElement("canvas");
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  g.fillStyle = on ? "#3a2d1f" : "#34302a";
  g.fillRect(0, 0, W, H);
  // moonlight through the window, always there
  const mg = g.createRadialGradient(W * 0.2, H * 0.5, 10, W * 0.2, H * 0.6, W * 0.35);
  mg.addColorStop(0, "rgba(200,210,230,0.10)");
  mg.addColorStop(1, "rgba(200,210,230,0)");
  g.fillStyle = mg; g.fillRect(0, 0, W, H);
  if (on) {
    const rg = g.createRadialGradient(lamp.x, lamp.bottom, 10, lamp.x, lamp.bottom + H * 0.2, Math.max(W, H) * 0.7);
    rg.addColorStop(0, "rgba(255,206,120,0.85)");
    rg.addColorStop(0.35, "rgba(242,169,59,0.35)");
    rg.addColorStop(1, "rgba(242,169,59,0)");
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    // cone under the shade onto the table
    g.fillStyle = "rgba(255,214,140,0.18)";
    g.beginPath();
    g.moveTo(lamp.x - lamp.sw / 2, lamp.bottom);
    g.lineTo(lamp.x + lamp.sw / 2, lamp.bottom);
    g.lineTo(lamp.x + lamp.sw * 1.9, H * 0.64);
    g.lineTo(lamp.x - lamp.sw * 1.9, H * 0.64);
    g.closePath(); g.fill();
    // glowing shade and bulb
    g.fillStyle = `rgb(${AMBER.join(",")})`;
    g.beginPath();
    g.moveTo(lamp.x - lamp.sw * 0.12, lamp.top);
    g.lineTo(lamp.x + lamp.sw * 0.12, lamp.top);
    g.lineTo(lamp.x + lamp.sw / 2, lamp.bottom);
    g.lineTo(lamp.x - lamp.sw / 2, lamp.bottom);
    g.closePath(); g.fill();
    g.fillStyle = "#fff3d6";
    g.beginPath(); g.ellipse(lamp.x, lamp.bottom + 4, lamp.sw * 0.13, lamp.sw * 0.1, 0, 0, Math.PI); g.fill();
  }
  drawStrokes(g, on ? "40,26,12" : CHALK, on ? 0.85 : 0.95, on ? 1.2 : 1.5);
  return c;
}

/* ---------- the dark sheet ---------- */

function paintDark() {
  dctx.setTransform(1, 0, 0, 1, 0, 0);
  dctx.globalCompositeOperation = "source-over";
  dctx.fillStyle = "#151514";
  dctx.fillRect(0, 0, dark.width, dark.height);
  dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // the same room, faint graphite on charcoal
  drawStrokes(dctx, "96,96,92", 0.32, 1);
  // tooth
  const img = dctx.getImageData(0, 0, dark.width, dark.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 10;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  dctx.putImageData(img, 0, 0);
}

let rubbing = false, last = null, since = 0;
function rub(a, b) {
  const R = clamp(Math.min(W, H) * 0.05, 22, 44);
  dctx.save();
  dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dctx.globalCompositeOperation = "destination-out";
  dctx.lineCap = "round";
  dctx.strokeStyle = "rgba(0,0,0,0.22)"; dctx.lineWidth = R * 2.4;
  dctx.beginPath(); dctx.moveTo(a.x, a.y); dctx.lineTo(b.x + 0.01, b.y); dctx.stroke();
  dctx.strokeStyle = "rgba(0,0,0,0.45)"; dctx.lineWidth = R * 1.5;
  dctx.beginPath(); dctx.moveTo(a.x, a.y); dctx.lineTo(b.x + 0.01, b.y); dctx.stroke();
  dctx.restore();
  since += Math.hypot(b.x - a.x, b.y - a.y);
  while (since > 7) {
    since -= 7;
    const t = rand();
    dust.push({ x: lerp(a.x, b.x, t) + jit(R * 0.7), y: lerp(a.y, b.y, t) + jit(R * 0.7), vx: jit(40) + (b.x - a.x) * 0.8, vy: -20 - rand() * 60, r: 0.8 + rand() * 2.2, life: 1, c: rand() < 0.7 ? "22,22,21" : CHALK });
  }
}
dark.addEventListener("pointerdown", (e) => { rubbing = true; dark.setPointerCapture?.(e.pointerId); last = { x: e.clientX, y: e.clientY }; rub(last, { x: last.x + 0.5, y: last.y }); });
dark.addEventListener("pointermove", (e) => { if (!rubbing) return; const p = { x: e.clientX, y: e.clientY }; rub(last, p); last = p; });
const stopRub = () => { rubbing = false; };
dark.addEventListener("pointerup", stopRub);
dark.addEventListener("pointercancel", stopRub);

const probe = document.createElement("canvas");
probe.width = 64; probe.height = 40;
const pctx = probe.getContext("2d", { willReadFrequently: true });
function cleared() {
  pctx.clearRect(0, 0, 64, 40);
  pctx.drawImage(dark, 0, 0, 64, 40);
  const d = pctx.getImageData(0, 0, 64, 40).data;
  let gone = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 140) gone++;
  return gone / (64 * 40);
}

/* ---------- chalk dust ---------- */

const dust = [];
function stepDust(dt) {
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.vy += 900 * dt; p.vx *= 0.98;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.life -= dt * 0.7;
    if (p.life <= 0 || p.y > H + 10) dust.splice(i, 1);
  }
  if (dust.length > 700) dust.splice(0, dust.length - 700);
}

/* ---------- the chain ---------- */

const BEADS = 18, SEG = 9;
let chain = null, chainT = 0;
let dragging = false, dragPt = null, startY = 0, maxPull = 0;
function anchor() { return { x: lamp.x + lamp.sw * 0.3, y: lamp.bottom - 6 }; }
function dropChain() {
  const a = anchor();
  chain = Array.from({ length: BEADS + 1 }, () => ({ x: a.x, y: a.y, px: a.x, py: a.y }));
  pullBtn.hidden = false;
  hint.textContent = "There’s the chain. Give it a tug.";
}
pullBtn.addEventListener("pointerdown", (e) => {
  dragging = true; pullBtn.setPointerCapture?.(e.pointerId);
  dragPt = { x: e.clientX, y: e.clientY }; startY = chain[BEADS].y; maxPull = 0;
});
pullBtn.addEventListener("pointermove", (e) => { if (dragging) dragPt = { x: e.clientX, y: e.clientY }; });
const release = () => { if (!dragging) return; dragging = false; dragPt = null; if (maxPull > 26) toggleLamp(); };
pullBtn.addEventListener("pointerup", release);
pullBtn.addEventListener("pointercancel", release);
pullBtn.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); chain[BEADS].y += 30; toggleLamp(); }
});

function toggleLamp() {
  lampOn = !lampOn;
  pullBtn.setAttribute("aria-pressed", lampOn);
  dark.classList.toggle("gone", lampOn);
  docEl.classList.toggle("lit", lampOn);
  hint.textContent = lampOn ? "Light at last. Darken to start over." : "Dark again, but you know where the chain is.";
}

function stepChain(dt) {
  const steps = 3, h = dt / steps;
  for (let s = 0; s < steps; s++) {
    const a = anchor();
    chain[0].x = a.x; chain[0].y = a.y;
    for (let i = 1; i <= BEADS; i++) {
      const p = chain[i];
      const vx = (p.x - p.px) * 0.99, vy = (p.y - p.py) * 0.99;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + 1600 * h * h;
    }
    if (dragging && dragPt) {
      const e = chain[BEADS];
      e.x += (dragPt.x - e.x) * 0.6; e.y += (dragPt.y - e.y) * 0.6;
      maxPull = Math.max(maxPull, e.y - startY);
    }
    for (let k = 0; k < 8; k++) {
      for (let i = 0; i < BEADS; i++) {
        const A = chain[i], B = chain[i + 1];
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1;
        const diff = (d - SEG) / d;
        if (i === 0) { B.x -= dx * diff; B.y -= dy * diff; }
        else { A.x += dx * diff * 0.5; A.y += dy * diff * 0.5; B.x -= dx * diff * 0.5; B.y -= dy * diff * 0.5; }
      }
    }
  }
}

function drawChain(g) {
  const lit = litK;
  for (let i = 1; i <= BEADS; i++) {
    const p = chain[i];
    g.fillStyle = `rgb(${Math.round(lerp(205, 120, lit))},${Math.round(lerp(200, 92, lit))},${Math.round(lerp(190, 52, lit))})`;
    g.beginPath(); g.arc(p.x, p.y, 2.8, 0, Math.PI * 2); g.fill();
  }
  const e = chain[BEADS], q = chain[BEADS - 1];
  const ang = Math.atan2(e.x - q.x, e.y - q.y);
  g.save();
  g.translate(e.x, e.y + 2); g.rotate(-ang);
  g.fillStyle = `rgb(${AMBER.join(",")})`;
  g.beginPath(); g.moveTo(-4, 0); g.lineTo(4, 0); g.lineTo(8, 22); g.lineTo(-8, 22); g.closePath(); g.fill();
  g.restore();
  pullBtn.style.transform = `translate(${e.x}px, ${e.y + 12}px)`;
}

/* ---------- loop ---------- */

let lastT = 0, lastProbe = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - (lastT || now)) / 1000);
  lastT = now;
  litK += ((lampOn ? 1 : 0) - litK) * (1 - Math.exp(-dt * 3));

  rctx.setTransform(1, 0, 0, 1, 0, 0);
  rctx.globalAlpha = 1;
  rctx.drawImage(roomOff, 0, 0);
  if (litK > 0.002) { rctx.globalAlpha = litK; rctx.drawImage(roomOn, 0, 0); rctx.globalAlpha = 1; }

  if (!chain && now - lastProbe > 250) {
    lastProbe = now;
    if (cleared() > 0.3) dropChain();
  }

  stepDust(dt);
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fctx.clearRect(0, 0, W, H);
  for (const p of dust) {
    fctx.fillStyle = `rgba(${p.c},${clamp(p.life, 0, 1) * 0.9})`;
    fctx.fillRect(p.x, p.y, p.r, p.r);
  }
  if (chain) { stepChain(dt); drawChain(fctx); }
  requestAnimationFrame(frame);
}

function layout() {
  W = innerWidth; H = innerHeight;
  dpr = Math.min(2, devicePixelRatio || 1);
  for (const c of [room, dark, fx]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  buildRoom();
  roomOff = renderRoom(false);
  roomOn = renderRoom(true);
  paintDark();
  if (chain) { const a = anchor(); chain.forEach((p, i) => { p.x = p.px = a.x; p.y = p.py = a.y + i * SEG; }); }
}

function reset() {
  lampOn = false;
  dark.classList.remove("gone");
  docEl.classList.remove("lit");
  paintDark();
  chain = null;
  pullBtn.hidden = true;
  pullBtn.setAttribute("aria-pressed", "false");
  hint.textContent = "The lamp is off. Rub the dark away until you find the chain.";
}
document.getElementById("reset").addEventListener("click", reset);

let rt;
addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(layout, 150); });

await document.fonts.ready;
layout();
requestAnimationFrame(frame);
