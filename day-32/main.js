// Day 32 · ASCII Darkroom
// A contact sheet of six prints, each painted in code. Hovering a print shows
// the same picture set in type. Opening one breaks the print into glyphs (one
// per cell, chosen by brightness), which pour out of the small print and pile
// up, bottom row first, inside the enlargement. Once every glyph has landed the
// type develops back into the photograph. Back plays the pour in reverse.

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s) => document.querySelector(s);
const sheet = $("#sheet"), list = $("#prints"), view = $("#view"), frame = $("#frame");
const big = $("#big"), fx = $("#fx"), backBtn = $("#back");
const fxc = fx.getContext("2d");

const SLATE = [22, 24, 27], BONE = [233, 226, 210], SULPHUR = "#efd84a";
const W = 960, H = 540; // the painting space for every print
let COLS = 96, ROWS = 54; // glyph grid for the enlargement, coarser on small screens
const RAMP = " .,:;-=+*#%@";

let seed = 32;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---------- Six prints, painted in grey ---------- */

const g = (v) => `rgb(${v} ${v} ${v})`;
function skyGrad(c, top, bottom, y0, y1) {
  const gr = c.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, g(top));
  gr.addColorStop(1, g(bottom));
  return gr;
}

const PRINTS = [
  { name: "Pier", meta: "12 s at f/8, split grade", paint(c) {
    c.fillStyle = skyGrad(c, 70, 228, 0, 330); c.fillRect(0, 0, W, 330);
    const glow = c.createRadialGradient(650, 300, 10, 650, 300, 260);
    glow.addColorStop(0, "rgb(255 255 255 / 0.9)"); glow.addColorStop(1, "rgb(255 255 255 / 0)");
    c.fillStyle = glow; c.fillRect(0, 0, W, 330);
    c.fillStyle = g(252); c.beginPath(); c.arc(650, 312, 34, 0, Math.PI * 2); c.fill();
    c.fillStyle = skyGrad(c, 70, 14, 330, H); c.fillRect(0, 330, W, H - 330);
    for (let i = 0; i < 120; i++) { // the sun's road on the water
      const y = 336 + Math.pow(rand(), 1.6) * 200, spread = 20 + (y - 330) * 0.7;
      c.fillStyle = `rgb(240 240 240 / ${0.35 + rand() * 0.5})`;
      c.fillRect(650 + (rand() - 0.5) * spread * 2, y, 10 + rand() * 40, 2 + rand() * 3);
    }
    c.fillStyle = g(8);
    c.fillRect(0, 296, 470, 14);
    for (let x = 12; x < 470; x += 38) c.fillRect(x, 300, 7, 80 + x * 0.05);
    c.fillRect(452, 268, 5, 30); c.beginPath(); c.arc(454.5, 263, 5, 0, Math.PI * 2); c.fill();
  } },
  { name: "Dunes", meta: "9 s at f/11, grade 3", paint(c) {
    c.fillStyle = skyGrad(c, 205, 245, 0, 260); c.fillRect(0, 0, W, H);
    const layers = [[250, 40, 0.006, 1, 175, 60], [310, 50, 0.009, 2.2, 205, 75], [380, 60, 0.007, 4.1, 230, 50], [460, 50, 0.011, 0.6, 196, 30]];
    for (const [base, amp, f, ph, lit, dark] of layers) {
      const ridge = (x) => base - amp * Math.pow(Math.abs(Math.sin(x * f + ph)), 1.6);
      c.fillStyle = g(lit); c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) c.lineTo(x, ridge(x));
      c.lineTo(W, H); c.fill();
      // Shade by slope: faces turned to the light are pale, the lee sides drop to dark.
      for (let x = 0; x <= W; x += 2) {
        const slope = ridge(x + 2) - ridge(x);
        const k = 0.5 + 0.5 * Math.tanh(slope * 0.9);
        c.fillStyle = g(Math.round(dark + (lit - dark) * k));
        c.fillRect(x, ridge(x), 2.5, H);
      }
    }
  } },
  { name: "Window", meta: "20 s at f/5.6, dodged", paint(c) {
    c.fillStyle = g(26); c.fillRect(0, 0, W, H);
    c.fillStyle = g(42); c.fillRect(0, 400, W, H - 400);
    c.save(); c.transform(1, 0, -0.35, 1, 0, 0);
    c.fillStyle = g(236); c.fillRect(470, 70, 270, 250);
    c.fillStyle = g(30); c.fillRect(470 + 128, 70, 14, 250); c.fillRect(470, 186, 270, 14);
    c.restore();
    c.save(); c.transform(1, 0, -1.4, 0.45, 0, 0); // the patch on the floor
    c.fillStyle = g(150); c.fillRect(1050, 900, 260, 170);
    c.restore();
    c.fillStyle = g(6); // a plant on the sill
    c.fillRect(170, 330, 80, 74);
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.28;
      c.beginPath(); c.ellipse(210 + Math.cos(a) * 70, 330 + Math.sin(a) * 70, 46, 13, a, 0, Math.PI * 2); c.fill();
    }
  } },
  { name: "Palms", meta: "7 s at f/16, grade 4", paint(c) {
    c.fillStyle = skyGrad(c, 120, 250, 0, 470); c.fillRect(0, 0, W, H);
    c.fillStyle = g(6); c.fillRect(0, 470, W, 70);
    c.strokeStyle = g(6); c.lineCap = "round";
    for (const [x, lean, h] of [[300, 60, 360], [620, -40, 300], [760, 90, 250]]) {
      const tx = x + lean, ty = 470 - h;
      c.lineWidth = 16; c.beginPath(); c.moveTo(x, 470); c.quadraticCurveTo(x + lean * 0.1, 470 - h * 0.6, tx, ty); c.stroke();
      c.lineWidth = 6;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.3, r = 110 + (i % 3) * 25;
        c.beginPath(); c.moveTo(tx, ty);
        c.quadraticCurveTo(tx + Math.cos(a) * r * 0.6, ty + Math.sin(a) * r * 0.3 - 40, tx + Math.cos(a) * r, ty + Math.abs(Math.sin(a)) * 60 + 20);
        c.stroke();
      }
    }
  } },
  { name: "Stairs", meta: "15 s at f/8, burned edges", paint(c) {
    c.fillStyle = g(30); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 12; i++) {
      const y = 60 + i * 42, x = 120 + i * 58;
      c.fillStyle = g(214 - i * 6); c.fillRect(x, y, W, 14); // lit treads
      c.fillStyle = g(70 - i * 2); c.fillRect(x, y + 14, W, 28); // risers in shade
    }
    c.fillStyle = g(4); c.fillRect(0, 0, 120, H);
    c.strokeStyle = g(200); c.lineWidth = 4; c.beginPath(); c.moveTo(120, 30); c.lineTo(860, 540); c.stroke();
    c.fillStyle = g(8); c.fillRect(352, 150, 12, 44); c.beginPath(); c.arc(358, 142, 8, 0, Math.PI * 2); c.fill();
  } },
  { name: "Moon", meta: "40 s at f/4, grade 2", paint(c) {
    c.fillStyle = skyGrad(c, 14, 70, 0, 420); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { c.fillStyle = g(150 + rand() * 105); c.fillRect(rand() * W, rand() * 360, 2, 2); }
    const glow = c.createRadialGradient(690, 130, 30, 690, 130, 190);
    glow.addColorStop(0, "rgb(255 255 255 / 0.4)"); glow.addColorStop(1, "rgb(255 255 255 / 0)");
    c.fillStyle = glow; c.fillRect(0, 0, W, H);
    c.fillStyle = g(246); c.beginPath(); c.arc(690, 130, 52, 0, Math.PI * 2); c.fill();
    c.fillStyle = g(205); for (const [dx, dy, r] of [[-14, -10, 12], [18, 12, 9], [6, -24, 6]]) { c.beginPath(); c.arc(690 + dx, 130 + dy, r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = g(5); c.beginPath(); c.moveTo(0, H);
    const roofs = [[0, 400], [110, 330], [220, 400], [230, 360], [380, 360], [380, 300], [470, 250], [560, 300], [560, 380], [700, 380], [760, 320], [820, 380], [W, 380]];
    for (const [x, y] of roofs) c.lineTo(x, y);
    c.lineTo(W, H); c.fill();
    c.fillRect(150, 300, 18, 50); c.fillRect(500, 222, 14, 40);
    c.fillStyle = g(225); c.fillRect(440, 330, 22, 26); c.fillRect(735, 410, 18, 22);
  } },
];

/* ---------- Develop each painting: grain, vignette, then bone-on-slate tone ---------- */

function develop(p) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  seed = 100 + PRINTS.indexOf(p);
  p.paint(ctx);
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  const lum = new Float32Array(W * H);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const vx = (x / W - 0.5) * 1.6, vy = (y / H - 0.5) * 1.6;
    const vig = 1 - 0.28 * (vx * vx + vy * vy);
    let v = (d[i * 4] / 255) * vig + (rand() - 0.5) * 0.07;
    v = Math.min(1, Math.max(0, v));
    lum[i] = v;
    d[i * 4] = SLATE[0] + (BONE[0] - SLATE[0]) * v;
    d[i * 4 + 1] = SLATE[1] + (BONE[1] - SLATE[1]) * v;
    d[i * 4 + 2] = SLATE[2] + (BONE[2] - SLATE[2]) * v;
  }
  ctx.putImageData(img, 0, 0);
  p.photo = c;
  p.lum = lum;
}

// Average brightness per glyph cell.
function cells(p, cols, rows) {
  const out = new Float32Array(cols * rows);
  const cw = W / cols, ch = H / rows;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    let s = 0, n = 0;
    for (let y = Math.floor(r * ch); y < (r + 1) * ch; y += 2) for (let x = Math.floor(q * cw); x < (q + 1) * cw; x += 2) { s += p.lum[y * W + x]; n++; }
    out[r * cols + q] = s / n;
  }
  return out;
}

/* ---------- Glyph atlas: every ramp character in bone and in sulphur ---------- */

const GS = 48;
const atlas = document.createElement("canvas");
function buildAtlas() {
  atlas.width = GS * RAMP.length; atlas.height = GS * 2;
  const a = atlas.getContext("2d");
  a.font = `${GS * 0.92}px "Departure Mono"`;
  a.textAlign = "center"; a.textBaseline = "middle";
  [`rgb(${BONE.join(" ")})`, SULPHUR].forEach((col, row) => {
    a.fillStyle = col;
    [...RAMP].forEach((ch, i) => a.fillText(ch, i * GS + GS / 2, row * GS + GS / 2 + 2));
  });
}
const glyphOf = (v) => {
  const k = Math.min(RAMP.length - 1, Math.floor(v * RAMP.length * 1.04));
  return { k, hot: v > 0.86 ? 1 : 0 };
};

function drawType(ctx, p, cols, rows, w, h) {
  const v = cells(p, cols, rows);
  const cw = w / cols, ch = h / rows, s = Math.min(cw, ch) * 1.15;
  ctx.fillStyle = `rgb(${SLATE.join(" ")})`;
  ctx.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const { k, hot } = glyphOf(v[r * cols + q]);
    if (!k) continue;
    ctx.drawImage(atlas, k * GS, hot * GS, GS, GS, q * cw + (cw - s) / 2, r * ch + (ch - s) / 2, s, s);
  }
}

/* ---------- The contact sheet ---------- */

function buildSheet() {
  PRINTS.forEach((p, i) => {
    const li = document.createElement("li");
    li.className = "print";
    li.innerHTML = `<button type="button" aria-label="Open ${p.name}"><span class="paper"><canvas class="photo"></canvas><canvas class="type"></canvas></span><span class="cap"><span><span class="no">${String(i + 1).padStart(2, "0")}</span><b>${p.name}</b></span></span></button>`;
    const photo = li.querySelector(".photo"), type = li.querySelector(".type");
    photo.width = 480; photo.height = 270;
    photo.getContext("2d").drawImage(p.photo, 0, 0, 480, 270);
    type.width = 640; type.height = 360;
    drawType(type.getContext("2d"), p, 64, 36, 640, 360);
    li.querySelector("button").addEventListener("click", () => open(i));
    p.li = li;
    list.appendChild(li);
  });
}

/* ---------- The pour ---------- */

let anim = null; // { p, glyphs, t, dir, T, onDone }
let current = -1;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function sizeFx() {
  const dpr = Math.min(devicePixelRatio, 2);
  fx.width = innerWidth * dpr; fx.height = innerHeight * dpr;
  fxc.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function makeGlyphs(p, a, b) {
  const v = cells(p, COLS, ROWS);
  const out = [];
  const acw = a.width / COLS, ach = a.height / ROWS, bcw = b.width / COLS, bch = b.height / ROWS;
  seed = 7 + PRINTS.indexOf(p);
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
    const { k, hot } = glyphOf(v[r * COLS + q]);
    if (!k) continue;
    out.push({
      k, hot,
      sx: a.left + (q + 0.5) * acw, sy: a.top + (r + 0.5) * ach, ss: Math.min(acw, ach) * 1.15,
      ex: b.left + (q + 0.5) * bcw, ey: b.top + (r + 0.5) * bch, es: Math.min(bcw, bch) * 1.15,
      // Bottom rows leave first so the enlargement fills from the floor up.
      delay: ((ROWS - 1 - r) / ROWS) * 0.95 + rand() * 0.3 + Math.abs(q / COLS - 0.5) * 0.15,
      dur: 0.7 + rand() * 0.25,
      hop: 40 + rand() * 120,
    });
  }
  const T = Math.max(...out.map((o) => o.delay + o.dur));
  return { glyphs: out, T };
}

function drawPour(t) {
  fxc.clearRect(0, 0, innerWidth, innerHeight);
  for (const o of anim.glyphs) {
    const u = Math.min(1, Math.max(0, (t - o.delay) / o.dur));
    let x, y, s;
    if (u <= 0) { x = o.sx; y = o.sy; s = o.ss; }
    else if (u >= 1) { x = o.ex; y = o.ey; s = o.es; }
    else {
      const e = ease(u);
      x = o.sx + (o.ex - o.sx) * e;
      // A hop out of the print, then gravity brings it down into its cell.
      y = o.sy + (o.ey - o.sy) * (u * u) - o.hop * 4 * u * (1 - u);
      s = o.ss + (o.es - o.ss) * e;
    }
    fxc.drawImage(atlas, o.k * GS, o.hot * GS, GS, GS, x - s / 2, y - s / 2, s, s);
  }
}

function open(i) {
  if (anim) return;
  const p = PRINTS[i];
  current = i;
  view.hidden = false;
  view.classList.remove("ready");
  frame.classList.remove("shown");
  $("#view-title").textContent = p.name;
  $("#view-meta").textContent = p.meta;
  const bctx = big.getContext("2d");
  big.width = W * 2; big.height = H * 2;
  bctx.drawImage(p.photo, 0, 0, W * 2, H * 2);
  const a = p.li.querySelector(".paper").getBoundingClientRect();
  const b = frame.getBoundingClientRect();
  COLS = Math.max(48, Math.min(96, Math.round(b.width / 14 / 16) * 16));
  ROWS = (COLS * 9) / 16;
  const { glyphs, T } = makeGlyphs(p, a, b);
  p.li.classList.add("out");
  sheet.classList.add("away");
  sheet.inert = true;
  anim = { glyphs, T, t: 0, dir: 1, phase: "pour" };
  if (reduceMotion) { finishOpen(); return; }
}
function finishOpen() {
  fxc.clearRect(0, 0, innerWidth, innerHeight);
  frame.classList.add("shown");
  big.style.opacity = "";
  view.classList.add("ready");
  anim = null;
  backBtn.focus({ preventScroll: true });
}

function close() {
  if (anim || current < 0) return;
  const p = PRINTS[current];
  const a = p.li.querySelector(".paper").getBoundingClientRect();
  const b = frame.getBoundingClientRect();
  const { glyphs, T } = makeGlyphs(p, a, b);
  view.classList.remove("ready");
  anim = { glyphs, T, t: T, dir: -1, phase: "undevelop", k: 0 };
  if (reduceMotion) { finishClose(); }
}
function finishClose() {
  const p = PRINTS[current];
  fxc.clearRect(0, 0, innerWidth, innerHeight);
  view.hidden = true;
  frame.classList.remove("shown");
  p.li.classList.remove("out");
  sheet.classList.remove("away");
  sheet.inert = false;
  anim = null;
  p.li.querySelector("button").focus({ preventScroll: true });
  current = -1;
}
backBtn.addEventListener("click", close);
addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

/* ---------- Clock ---------- */

let last = performance.now();
function frameLoop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (anim) {
    if (anim.phase === "pour") {
      anim.t += dt;
      drawPour(anim.t);
      if (anim.t >= anim.T + 0.15) { anim.phase = "develop"; anim.k = 0; frame.classList.add("shown"); }
    } else if (anim.phase === "develop") {
      // The type stays on top and fades as the photograph comes up under it.
      anim.k = Math.min(1, anim.k + dt / 0.9);
      big.style.opacity = String(ease(anim.k));
      fx.style.opacity = String(1 - ease(Math.max(0, anim.k - 0.25) / 0.75));
      if (anim.k >= 1) { fx.style.opacity = ""; finishOpen(); }
    } else if (anim.phase === "undevelop") {
      anim.k = Math.min(1, anim.k + dt / 0.5);
      drawPour(anim.T);
      fx.style.opacity = String(ease(Math.min(1, anim.k * 1.6)));
      big.style.opacity = String(1 - ease(anim.k));
      if (anim.k >= 1) { fx.style.opacity = ""; frame.classList.remove("shown"); big.style.opacity = ""; anim.phase = "return"; sheet.classList.remove("away"); }
    } else if (anim.phase === "return") {
      anim.t -= dt * 1.35;
      drawPour(Math.max(0, anim.t));
      if (anim.t <= 0) finishClose();
    }
  }
  requestAnimationFrame(frameLoop);
}

addEventListener("resize", sizeFx);

async function start() {
  await document.fonts.load('48px "Departure Mono"').catch(() => {});
  sizeFx();
  buildAtlas();
  PRINTS.forEach(develop);
  buildSheet();
  requestAnimationFrame(frameLoop);
}
start();
