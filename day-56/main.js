// Lino Press: every page change is a print run. The carved block for the
// next page slides onto the bed, the brayer rolls teal ink over its raised
// surface, a fresh sheet folds over from the left and presses down, then
// peels back the way it came, landing face up with the new page printed on
// it. The block (right) is the mirror image; the sheet (left) reads true.

const cv = document.getElementById("bed");
const g = cv.getContext("2d");
const nav = document.querySelector(".nav");
const textOut = document.getElementById("text");

const SW = 500, SH = 650;           // sheet and block size
const TEAL = [29, 106, 102], TOMATO = "#e5533d", PAPER = "#f3e6cc", LINO = "#7d6f5e", CARVED = "#c9b493";
let W = 0, H = 0, dpr = 1;

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/* ---------- page content ---------- */
const PAGES = [
  { title: "Ferrule Press", lines: ["Hand-carved prints from a", "small studio by the canal."], motif: "waves", foot: "Est. in a boathouse" },
  { title: "Prints", lines: ["Heron at Low Tide, 30 × 40", "The Lock Keeper, 21 × 30", "Reed Bed in Wind, 40 × 50"], motif: "heron", foot: "Editions of twenty" },
  { title: "Classes", lines: ["Saturday mornings.", "Carve a block, pull an", "edition of ten, take it home."], motif: "leaf", foot: "Gouges and tea provided" },
  { title: "Visit", lines: ["Open Thursday to Sunday,", "eleven until five.", "Ring the bell twice."], motif: "sun", foot: "Wharf Lane, unit 4" },
];

function motif(ctx, kind, cx, cy, s) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (kind === "waves") {
    ctx.lineWidth = 14 * s;
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      for (let x = -190; x <= 190; x += 6) { const y = r * 34 + Math.sin(x * 0.045 + r * 1.3) * 12; x === -190 ? ctx.moveTo(cx + x * s, cy + y * s) : ctx.lineTo(cx + x * s, cy + y * s); }
      ctx.stroke();
    }
  } else if (kind === "heron") {
    ctx.lineWidth = 12 * s;
    ctx.beginPath(); ctx.moveTo(cx - 10 * s, cy + 120 * s); ctx.lineTo(cx - 4 * s, cy + 40 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 14 * s, cy + 120 * s); ctx.lineTo(cx + 8 * s, cy + 40 * s); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy + 10 * s, 46 * s, 34 * s, -0.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 30 * s, cy - 10 * s); ctx.quadraticCurveTo(cx + 70 * s, cy - 50 * s, cx + 40 * s, cy - 90 * s); ctx.quadraticCurveTo(cx + 20 * s, cy - 120 * s, cx + 50 * s, cy - 125 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 50 * s, cy - 125 * s); ctx.lineTo(cx + 105 * s, cy - 118 * s); ctx.lineTo(cx + 50 * s, cy - 112 * s); ctx.fill();
    ctx.lineWidth = 8 * s;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(cx - 160 * s, cy + (128 + k * 16) * s); ctx.lineTo(cx + 160 * s, cy + (128 + k * 16) * s + Math.sin(k) * 6 * s); ctx.stroke(); }
  } else if (kind === "leaf") {
    ctx.beginPath(); ctx.moveTo(cx, cy - 130 * s); ctx.bezierCurveTo(cx + 120 * s, cy - 60 * s, cx + 90 * s, cy + 80 * s, cx, cy + 120 * s); ctx.bezierCurveTo(cx - 90 * s, cy + 80 * s, cx - 120 * s, cy - 60 * s, cx, cy - 130 * s); ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 7 * s;
    ctx.beginPath(); ctx.moveTo(cx, cy - 110 * s); ctx.lineTo(cx, cy + 150 * s); ctx.stroke();
    for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(cx, cy + k * 30 * s); ctx.lineTo(cx + 70 * s, cy + (k * 30 - 34) * s); ctx.moveTo(cx, cy + k * 30 * s); ctx.lineTo(cx - 70 * s, cy + (k * 30 - 34) * s); ctx.stroke(); }
    ctx.globalCompositeOperation = "source-over";
  } else if (kind === "sun") {
    ctx.beginPath(); ctx.arc(cx, cy, 62 * s, 0, 7); ctx.fill();
    ctx.lineWidth = 12 * s;
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, r0 = 84, r1 = k % 2 ? 116 : 136; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0 * s, cy + Math.sin(a) * r0 * s); ctx.lineTo(cx + Math.cos(a) * r1 * s, cy + Math.sin(a) * r1 * s); ctx.stroke(); }
  }
}

// the inked image of a page (true reading), as a mask in solid colour
function pageMask(i) {
  const c = document.createElement("canvas"); c.width = SW * 2; c.height = SH * 2;
  const x = c.getContext("2d"); x.scale(2, 2);
  const p = PAGES[i];
  x.fillStyle = x.strokeStyle = "#000";
  // border block with a carved inner frame
  x.fillRect(28, 28, SW - 56, SH - 56);
  x.globalCompositeOperation = "destination-out";
  x.fillRect(40, 40, SW - 80, SH - 80);
  x.globalCompositeOperation = "source-over";
  x.textAlign = "center";
  x.font = `700 ${p.title.length > 10 ? 54 : 70}px "Kalnia"`;
  x.fillText(p.title, SW / 2, 130);
  motif(x, p.motif, SW / 2, 300, 1);
  x.font = '600 21px "Hind"';
  p.lines.forEach((l, k) => x.fillText(l, SW / 2, 486 + k * 30));
  x.font = '400 16px "Hind"';
  x.fillText(p.foot.toUpperCase().split("").join(" "), SW / 2, SH - 62);
  return c;
}

/* ---------- textures ---------- */
const speck = document.createElement("canvas"); speck.width = SW; speck.height = SH;
{
  const s = speck.getContext("2d"), r = rng(5);
  // ink misses: little bald patches and the grain of the roll
  for (let i = 0; i < 2600; i++) { s.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.6})`; s.beginPath(); s.arc(r() * SW, r() * SH, 0.4 + r() * 1.6, 0, 7); s.fill(); }
  for (let i = 0; i < 120; i++) { s.fillStyle = "rgba(0,0,0,0.18)"; s.fillRect(0, r() * SH, SW, 0.6 + r() * 1.2); }
}
const gouge = document.createElement("canvas"); gouge.width = SW; gouge.height = SH;
{
  const s = gouge.getContext("2d"), r = rng(17);
  s.fillStyle = CARVED; s.fillRect(0, 0, SW, SH);
  for (let i = 0; i < 520; i++) {
    const x = r() * SW, y = r() * SH, a = (r() - 0.5) * 0.8 + (i % 2 ? 0 : Math.PI / 2), l = 10 + r() * 34;
    s.strokeStyle = `rgba(110, 88, 60, ${0.15 + r() * 0.25})`; s.lineWidth = 1 + r() * 2.5; s.lineCap = "round";
    s.beginPath(); s.moveTo(x, y); s.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); s.stroke();
  }
}
const paperTex = document.createElement("canvas"); paperTex.width = SW; paperTex.height = SH;
{
  const s = paperTex.getContext("2d"), r = rng(23);
  s.fillStyle = PAPER; s.fillRect(0, 0, SW, SH);
  for (let i = 0; i < 700; i++) { s.strokeStyle = `rgba(150, 110, 60, ${0.04 + r() * 0.06})`; s.lineWidth = 0.7; const x = r() * SW, y = r() * SH, a = r() * 3; s.beginPath(); s.moveTo(x, y); s.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); s.stroke(); }
}

// per page: the printed sheet (true), the block's raised surface (mirrored), its ink (mirrored)
const art = PAGES.map(() => null);
function build(i) {
  if (art[i]) return art[i];
  const mask = pageMask(i);
  const make = (fill, mirror, tex) => {
    const c = document.createElement("canvas"); c.width = SW * 2; c.height = SH * 2;
    const x = c.getContext("2d");
    if (mirror) { x.translate(SW * 2, 0); x.scale(-1, 1); }
    x.drawImage(mask, 0, 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = fill; x.fillRect(0, 0, SW * 2, SH * 2);
    if (tex) { x.globalCompositeOperation = "destination-out"; x.drawImage(tex, 0, 0, SW * 2, SH * 2); }
    return c;
  };
  const sheet = document.createElement("canvas"); sheet.width = SW * 2; sheet.height = SH * 2;
  { const x = sheet.getContext("2d"); x.drawImage(paperTex, 0, 0, SW * 2, SH * 2); x.globalAlpha = 0.93; x.drawImage(make(`rgb(${TEAL})`, false, speck), 0, 0); }
  art[i] = { sheet, raised: make(LINO, true), ink: make(`rgb(${TEAL.map((v) => v - 8)})`, true) };
  return art[i];
}

/* ---------- state and the print run ---------- */
let page = 0, next = 0, run = null;   // run.t in seconds
const T = { collect: [0, 0.6], swap: [0.3, 0.95], roll: [0.95, 2.05], lay: [2.05, 2.6], press: [2.6, 2.85], peel: [2.95, 3.9] };
const END = 4.0;
const prog = (k, t) => Math.max(0, Math.min(1, (t - T[k][0]) / (T[k][1] - T[k][0])));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

function setText(i) {
  const p = PAGES[i];
  textOut.innerHTML = `<h1>${p.title}</h1>${p.lines.map((l) => `<p>${l}</p>`).join("")}<p>${p.foot}</p>`;
}
setText(0);

nav.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || run) return;
  const i = +b.dataset.p;
  if (i === page) return;
  next = i; build(i);
  run = { t: 0 };
  nav.classList.add("busy");
  nav.querySelectorAll("button").forEach((x) => x.toggleAttribute("aria-current", x === b));
  b.setAttribute("aria-current", "page");
});

/* ---------- drawing ---------- */
function layout() {
  const s = Math.min((W - 32) / (SW * 2 + 120), (H - 150) / (SH + 70));
  return { s, hx: W / 2, top: Math.max(96, (H - SH * s) / 2 + 24) };
}

function drawBlock(L, a, inkTo, depth) {
  const { s, hx, top } = L;
  g.save();
  g.translate(hx, top);
  g.scale(s, s);
  // block thickness and shadow
  g.fillStyle = "rgba(40, 25, 10, 0.35)"; g.fillRect(8, 10, SW, SH);
  g.fillStyle = "#5c4c3c"; g.fillRect(0, 4, SW, SH);
  g.drawImage(gouge, 0, 0, SW, SH);
  g.drawImage(a.raised, 0, 0, SW, SH);
  if (inkTo > 0) {
    g.save(); g.beginPath(); g.rect(0, 0, SW, SH * inkTo); g.clip();
    g.globalAlpha = depth; g.drawImage(a.ink, 0, 0, SW, SH);
    // a wet sheen across the fresh ink
    g.globalCompositeOperation = "source-atop";
    const sh = g.createLinearGradient(0, 0, SW, SH);
    sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(0.5, "rgba(255,255,255,0.12)"); sh.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = sh; g.fillRect(0, 0, SW, SH);
    g.restore();
  }
  g.restore();
}

function drawSheetFlat(L, a, x0, dy = 0, alpha = 1) {
  const { s, top } = L;
  g.save(); g.globalAlpha = alpha;
  g.fillStyle = "rgba(40, 25, 10, 0.25)"; g.fillRect(x0 + 6 * s, top + dy + 8 * s, SW * s, SH * s);
  g.drawImage(a.sheet, x0, top + dy, SW * s, SH * s);
  g.restore();
}

// a sheet hinged at hx, angle th: 0 = face down on the block, PI = face up on the left
function drawSheetTurning(L, a, th, printed) {
  const { s, hx, top } = L;
  const c = Math.cos(th), w = SW * s * Math.abs(c), lift = Math.sin(th);
  const grow = 1 + lift * 0.05;         // the free edge comes up toward you a little
  const h = SH * s * grow, y = top - (h - SH * s) / 2;
  // shadow cast on the bed
  g.fillStyle = `rgba(40, 25, 10, ${0.18 + 0.2 * lift})`;
  if (c > 0) g.fillRect(hx, top + 10 * s, w + lift * 40 * s, SH * s);
  else g.fillRect(hx - w - lift * 40 * s, top + 10 * s, w + lift * 40 * s, SH * s);
  if (w < 0.5) return;
  if (c > 0) {
    // the back of the sheet: plain paper, shaded as it tilts
    g.drawImage(paperTex, hx, y, w, h);
    g.fillStyle = `rgba(60, 40, 20, ${0.25 * lift})`; g.fillRect(hx, y, w, h);
  } else {
    g.save(); g.translate(hx - w, y);
    if (printed) g.drawImage(a.sheet, 0, 0, w, h); else g.drawImage(paperTex, 0, 0, w, h);
    const sh = g.createLinearGradient(w, 0, 0, 0);
    sh.addColorStop(0, `rgba(60, 40, 20, ${0.3 * lift})`); sh.addColorStop(1, `rgba(255, 250, 235, ${0.15 * lift})`);
    g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.restore();
  }
}

function drawRoller(L, y, ink) {
  const { s, hx } = L;
  const x0 = hx - 16 * s, x1 = hx + (SW + 16) * s, r = 20 * s;
  g.fillStyle = "rgba(40, 25, 10, 0.3)"; g.fillRect(x0 + 6 * s, y - r + 10 * s, x1 - x0, r * 2);
  const gr = g.createLinearGradient(0, y - r, 0, y + r);
  gr.addColorStop(0, `rgb(${TEAL.map((v) => v + 60)})`); gr.addColorStop(0.45, `rgb(${TEAL})`); gr.addColorStop(1, `rgb(${TEAL.map((v) => v - 18)})`);
  g.fillStyle = ink ? gr : "#3b3b3b";
  g.beginPath(); g.roundRect(x0, y - r, x1 - x0, r * 2, r * 0.6); g.fill();
  // the frame and handle, tomato
  g.strokeStyle = TOMATO; g.lineWidth = 6 * s; g.lineCap = "round";
  g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 + 26 * s, y); g.lineTo(x1 + 60 * s, y + 70 * s); g.stroke();
  g.fillStyle = TOMATO; g.beginPath(); g.roundRect(x1 + 46 * s, y + 66 * s, 28 * s, 90 * s, 12 * s); g.fill();
}

function frame(now) {
  const L = layout();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // the bed: kraft board with a soft vignette
  g.fillStyle = "#b98e5f"; g.fillRect(0, 0, W, H);
  const vg = g.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, Math.max(W, H) * 0.7);
  vg.addColorStop(0, "rgba(255, 240, 210, 0.18)"); vg.addColorStop(1, "rgba(70, 45, 20, 0.3)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);

  const { s, hx, top } = L;
  const cur = build(page), nxt = build(next);
  if (!run) {
    drawBlock(L, cur, 1, 0.75);
    drawSheetFlat(L, cur, hx - SW * s);
  } else {
    run.t += 1 / 60;
    const t = run.t;
    // 1. the last print is collected off the top of the bed
    const cp = ease(prog("collect", t));
    if (cp < 1) drawSheetFlat(L, cur, hx - SW * s - cp * 40 * s, -cp * (top + SH * s + 40), 1 - cp * 0.3);
    // 2. the old block slides out to the right, the new one in
    const sp = ease(prog("swap", t));
    if (sp < 1) {
      g.save(); g.translate(sp * (W - hx + 40), 0); drawBlock(L, cur, 1, 0.75); g.restore();
      g.save(); g.translate((1 - sp) * (W - hx + 40), 0); drawBlock(L, nxt, 0, 1); g.restore();
    } else {
      // 3. roll the ink on; after the press the block keeps a lighter coat
      const rp = prog("roll", t), pp = prog("peel", t);
      const pass = rp < 0.5 ? ease(rp * 2) : 1;
      drawBlock(L, nxt, Math.min(1, pass * 1.02), t > T.press[1] ? 0.75 : 1);
      // 4. a fresh sheet folds over from the left and presses; 5. it peels back printed
      const lp = ease(prog("lay", t));
      if (t >= T.lay[0] && t < T.press[1]) {
        drawSheetTurning(L, nxt, Math.PI * (1 - lp), false);
      } else if (t >= T.press[1] && t < T.peel[0]) {
        drawSheetTurning(L, nxt, 0, false);
      } else if (t >= T.peel[0]) {
        drawSheetTurning(L, nxt, Math.PI * ease(pp), true);
      }
      if (rp > 0 && rp < 1) {
        const y = rp < 0.5 ? top + SH * s * ease(rp * 2) : top + SH * s * (1 - ease((rp - 0.5) * 2));
        drawRoller(L, y, true);
      }
      // the press: a quick shadow pulse
      const pr = prog("press", t);
      if (pr > 0 && pr < 1) { g.fillStyle = `rgba(30, 18, 8, ${Math.sin(pr * Math.PI) * 0.22})`; g.fillRect(0, 0, W, H); }
    }
    if (t >= END) { page = next; run = null; nav.classList.remove("busy"); setText(page); }
  }
  requestAnimationFrame(frame);
}

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
}
addEventListener("resize", resize);
document.fonts.ready.then(() => { resize(); build(0); requestAnimationFrame(frame); });
