// Melting Rebrand: the Day 43 bakery sheet, rebranded by the Day 44 wax melt.
// Two copies of the sheet are stacked. The top copy wears the new season and
// is revealed by a clip-path that follows a dripping wax front (the drip
// shape is ported from Day 44's shader). A canvas draws the glossy wax over
// the edge, and each piece of the sheet firms up out of a slumped, blurred
// state as the front passes it.

const CHERRY = "#b8202f", CREAM = "#f7efe0", FOREST = "#1f4a32";

const SEASONS = {
  spring: {
    bg: CREAM, ink: FOREST, acc: CHERRY, onAcc: CREAM,
    tag: "Bread from the corner oven, since this morning.",
    item: "Cherry and custard bun",
    desc: "Laminated dough, vanilla custard, and sour cherries roasted on top.",
    price: "3.80", label: "Blossom",
  },
  summer: {
    bg: CHERRY, ink: CREAM, acc: CREAM, onAcc: CHERRY,
    tag: "Open early, before the heat gets in.",
    item: "Cherry almond galette",
    desc: "Rye pastry, frangipane and halved cherries, baked dark at the edges.",
    price: "4.20", label: "Stone fruit",
  },
  autumn: {
    bg: FOREST, ink: CREAM, acc: CHERRY, onAcc: CREAM,
    tag: "Warm loaves for shorter afternoons.",
    item: "Walnut and sour cherry rye",
    desc: "Two days of proofing, a crackled crust and a dark, nutty crumb.",
    price: "6.50", label: "Leaf fall",
  },
  winter: {
    bg: CREAM, ink: CHERRY, acc: FOREST, onAcc: CREAM,
    tag: "Lights on, ovens on, door shut against the cold.",
    item: "Cardamom morning knot",
    desc: "Brioche twisted with cardamom sugar and finished with a frost of icing.",
    price: "3.60", label: "First frost",
  },
};
const ORDER = ["spring", "summer", "autumn", "winter"];

/* ---------- motifs (from Day 43), drawn around (0,0) at roughly unit 20 ---------- */
function motif(season, fill, stroke) {
  switch (season) {
    case "spring": {
      let s = "";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const x = (Math.cos(a) * 9).toFixed(2), y = (Math.sin(a) * 9).toFixed(2);
        s += `<ellipse cx="${x}" cy="${y}" rx="8" ry="6" transform="rotate(${(a * 180) / Math.PI} ${x} ${y})" fill="${fill}"/>`;
      }
      return s + `<circle r="4.5" fill="${stroke}"/>`;
    }
    case "summer": // a pair of cherries
      return `<path d="M-7 4 C-6 -8 0 -16 6 -20 M7 6 C6 -6 6 -14 6 -20" stroke="${stroke}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
        `<circle cx="-7" cy="8" r="8" fill="${fill}"/><circle cx="8" cy="10" r="8" fill="${fill}"/>` +
        `<path d="M6 -20 C12 -24 20 -22 22 -18 C16 -15 10 -16 6 -20 Z" fill="${stroke}"/>`;
    case "autumn":
      return `<path d="M0 -18 C12 -12 16 0 0 18 C-16 0 -12 -12 0 -18 Z" fill="${fill}"/>` +
        `<path d="M0 -14 L0 22 M0 -2 L7 -8 M0 6 L-7 0" stroke="${stroke}" stroke-width="2" stroke-linecap="round" fill="none"/>`;
    default: {
      let s = "";
      for (let i = 0; i < 6; i++) {
        s += `<g transform="rotate(${(i / 6) * 360})"><path d="M0 0 L0 -17 M0 -10 L-5 -15 M0 -10 L5 -15" stroke="${fill}" stroke-width="3.2" stroke-linecap="round" fill="none"/></g>`;
      }
      return s + `<circle r="3" fill="${fill}"/>`;
    }
  }
}

function mark(season) {
  const s = SEASONS[season];
  return `
    <ellipse cx="120" cy="196" rx="86" ry="10" fill="${s.ink}" opacity="0.15"/>
    <path d="M30 170 C30 96 72 58 120 58 C168 58 210 96 210 170 C210 186 196 192 120 192 C44 192 30 186 30 170 Z" fill="${s.ink}"/>
    <g stroke="${s.bg}" stroke-width="7" stroke-linecap="round" fill="none">
      <path d="M78 98 C92 118 96 146 90 176"/><path d="M120 82 C134 108 136 146 128 182"/><path d="M162 98 C174 120 174 148 166 176"/>
    </g>
    <g transform="translate(120 52) scale(1.6)">${motif(season, s.acc === s.bg ? s.ink : s.acc, s.acc === s.bg ? s.acc : s.ink)}</g>`;
}

function bag(season) {
  const s = SEASONS[season];
  const paper = CREAM, line = FOREST;
  const pop = s.acc === CREAM ? CHERRY : s.acc;
  let band = "";
  for (let i = 0; i < 6; i++) band += `<g transform="translate(${92 + i * 28} 196) scale(0.62)">${motif(season, i % 2 ? line : CHERRY, line)}</g>`;
  return `
    <ellipse cx="160" cy="286" rx="104" ry="9" fill="#000" opacity="0.15"/>
    <path d="M72 78 L248 78 L262 280 L58 280 Z" fill="${paper}"/>
    <path d="M72 78 L248 78 L244 52 L76 52 Z" fill="#e6dbc6"/>
    <path d="M82 60 L92 70 L102 60 L112 70 L122 60 L132 70 L142 60 L152 70 L162 60 L172 70 L182 60 L192 70 L202 60 L212 70 L222 60 L232 70 L240 62" stroke="${line}" stroke-width="2" fill="none" opacity="0.35"/>
    <rect x="62" y="178" width="196" height="36" fill="#efe2cc"/>
    ${band}
    <circle cx="160" cy="132" r="36" fill="${pop}"/>
    <circle cx="160" cy="132" r="36" fill="none" stroke="${CREAM}" stroke-width="2.5" stroke-dasharray="3 5"/>
    <text x="160" y="129" text-anchor="middle" font-family="Shrikhand" font-size="12" fill="${CREAM}">Proof</text>
    <text x="160" y="146" text-anchor="middle" font-family="Shrikhand" font-size="12" fill="${CREAM}">&amp; Crumb</text>
    <text x="160" y="250" text-anchor="middle" font-family="Golos Text" font-weight="700" font-size="12" fill="${line}">${s.label.toUpperCase()}</text>`;
}

function pattern(season) {
  const s = SEASONS[season];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
    <rect width="56" height="56" fill="${s.acc === s.bg ? s.ink : s.acc}"/>
    <g transform="translate(14 14) scale(0.5)">${motif(season, s.bg, s.ink === s.bg ? s.acc : s.bg)}</g>
    <g transform="translate(42 42) scale(0.5) rotate(30)">${motif(season, s.bg, s.bg)}</g>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/* ---------- one copy of the sheet ---------- */
function sheet(season) {
  const s = SEASONS[season];
  const btns = ORDER.map((k) => `<button type="button" data-s="${k}" aria-pressed="${k === season}">${k[0].toUpperCase() + k.slice(1)}</button>`).join("");
  return `
  <main class="sheet">
    <header class="head">
      <div class="r">
        <p class="eyebrow">Brand sheet</p>
        <h1>Proof &amp; Crumb</h1>
        <p class="tag">${s.tag}</p>
      </div>
      <div class="seasons r" role="group" aria-label="Season">${btns}</div>
    </header>
    <div class="grid">
      <section class="tile mark-tile r"><h2>Mark</h2>
        <svg viewBox="0 0 240 240" role="img" aria-label="The bakery mark: a scored round loaf with a seasonal motif">${mark(season)}</svg>
        <p class="word">Proof &amp; Crumb</p></section>
      <section class="tile colours r"><h2>Colour</h2>
        <div class="swatches">
          <div class="sw c1"><b>Cherry</b><span>#B8202F</span></div>
          <div class="sw c2"><b>Cream</b><span>#F7EFE0</span></div>
          <div class="sw c3"><b>Forest</b><span>#1F4A32</span></div>
        </div></section>
      <section class="tile type r"><h2>Type</h2>
        <p class="aa">Aa</p><p class="spec"><b>Shrikhand</b> for signs and stickers</p>
        <p class="aa2">Aa</p><p class="spec"><b>Golos Text</b> for menus and labels</p></section>
      <section class="tile pack r"><h2>Packaging</h2>
        <svg viewBox="0 0 320 300" role="img" aria-label="A paper bread bag with a seasonal band and a round sticker">${bag(season)}</svg></section>
      <section class="tile pattern r"><h2>Pattern</h2><div class="tilebox" style='background-image:${pattern(season)}'></div></section>
      <section class="tile special r"><h2>On the counter</h2>
        <p class="item">${s.item}</p><p class="desc">${s.desc}</p><p class="price"><span>£${s.price}</span></p></section>
    </div>
  </main>`;
}

/* ---------- the drip front (ported from the Day 44 shader) ---------- */
const h1 = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
let seed = 0;
function front(xn, pr, H) {
  // base: a gently wavy line, then rounded drips, one per cell
  const base = (pr * 1.32 - 0.16) * H + Math.sin(xn * 7 + seed) * 10 * pr;
  let drip = 0;
  const cells = 10;
  for (let k = -1; k <= 1; k++) {
    const cell = Math.floor(xn * cells) + k;
    const cx = (cell + 0.25 + 0.5 * h1(cell + 11 + seed)) / cells;
    const w = (0.22 + 0.3 * h1(cell + 5 + seed)) / cells;
    const len = (0.03 + 0.12 * h1(cell + 23 + seed)) * H * Math.min(1, pr / 0.5);
    const q = (xn - cx) / w;
    drip = Math.max(drip, len * Math.sqrt(Math.max(0, 1 - q * q)));
  }
  return base + drip;
}

/* ---------- wiring ---------- */
const stage = document.getElementById("stage");
const oldL = document.getElementById("old"), newL = document.getElementById("new");
const wax = document.getElementById("wax"), g = wax.getContext("2d");
let current = "spring", busy = false, waxCol = CHERRY;

function paint(layer, season) {
  layer.dataset.season = season;
  layer.innerHTML = sheet(season);
}
function wire(layer) {
  layer.addEventListener("click", (e) => {
    const b = e.target.closest(".seasons button");
    if (b) melt(b.dataset.s);
  });
}
wire(oldL); wire(newL);

let pieces = [];
function melt(next) {
  if (busy || next === current) return;
  busy = true;
  seed = Math.random() * 100;
  const s = SEASONS[next];
  waxCol = s.bg === CREAM ? (s.acc === CHERRY ? CHERRY : FOREST) : s.bg;
  paint(newL, next);
  newL.setAttribute("aria-hidden", "false");
  oldL.setAttribute("aria-hidden", "true");
  const top = stage.getBoundingClientRect().top;
  pieces = [...newL.querySelectorAll(".r")].map((el) => {
    const r = el.getBoundingClientRect();
    el.classList.add("soft");
    return { el, x0: r.left, x1: r.right, y: r.top - top + Math.min(40, r.height * 0.25), done: false };
  });
  const t0 = performance.now(), dur = 2600;
  const W = stage.clientWidth, H = stage.clientHeight;
  size();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const pr = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    // clip the new sheet to everything above the front
    const pts = ["0px -40px", `${W}px -40px`];
    const N = Math.ceil(W / 6);
    const ys = new Float32Array(N + 1);
    for (let i = N; i >= 0; i--) {
      const x = (i / N) * W;
      ys[i] = front(x / W, pr, H);
      pts.push(`${x.toFixed(1)}px ${ys[i].toFixed(1)}px`);
    }
    newL.style.clipPath = `polygon(${pts.join(",")})`;
    drawWax(ys, W, H, pr);
    // firm up whatever the front has fully passed
    for (const p of pieces) {
      if (p.done) continue;
      const i0 = Math.max(0, Math.floor((p.x0 / W) * N)), i1 = Math.min(N, Math.ceil((p.x1 / W) * N));
      let min = Infinity;
      for (let i = i0; i <= i1; i++) min = Math.min(min, ys[i]);
      if (min > p.y) { p.done = true; p.el.classList.add("firm"); p.el.classList.remove("soft"); }
    }
    if (k < 1) { requestAnimationFrame(step); return; }
    // hand over: the bottom copy takes the new season, the top copy is cleared
    pieces.forEach((p) => { p.el.classList.add("firm"); p.el.classList.remove("soft"); });
    setTimeout(() => {
      paint(oldL, next);
      oldL.setAttribute("aria-hidden", "false");
      newL.style.clipPath = "inset(0 0 100% 0)";
      newL.setAttribute("aria-hidden", "true");
      newL.innerHTML = "";
      g.clearRect(0, 0, wax.width, wax.height);
      current = next;
      busy = false;
      const b = oldL.querySelector(`.seasons button[data-s="${next}"]`);
      if (b && document.activeElement && document.activeElement.closest(".seasons")) b.focus({ preventScroll: true });
    }, 650);
  };
  requestAnimationFrame(step);
}

function size() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  wax.width = Math.round(stage.clientWidth * dpr);
  wax.height = Math.round(stage.clientHeight * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// the wax: a thick band along the front that thins upward, a glossy lip and a shadow under it
function drawWax(ys, W, H, pr) {
  g.clearRect(0, 0, W, H);
  const N = ys.length - 1;
  const band = 120 + 60 * Math.sin(pr * Math.PI);
  const fade = Math.min(1, (1 - pr) * 5);
  const edge = () => { for (let i = 0; i <= N; i++) g.lineTo((i / N) * W, ys[i]); };
  // shadow under the lip
  g.save();
  g.beginPath(); g.moveTo(0, ys[0]); edge(); g.lineTo(W, ys[N] + 22); for (let i = N; i >= 0; i--) g.lineTo((i / N) * W, ys[i] + 22); g.closePath();
  g.fillStyle = `rgba(20, 10, 5, ${0.16 * fade})`;
  g.filter = "blur(6px)";
  g.fill();
  g.restore();
  // the wax body
  const mid = ys.reduce((a, b) => a + b, 0) / ys.length;
  const grad = g.createLinearGradient(0, mid - band - 80, 0, mid + 40);
  grad.addColorStop(0, hexA(waxCol, 0));
  grad.addColorStop(0.55, hexA(waxCol, 0.85 * fade));
  grad.addColorStop(1, hexA(waxCol, 0.98 * fade));
  g.beginPath();
  g.moveTo(0, ys[0] - band);
  for (let i = 0; i <= N; i++) g.lineTo((i / N) * W, ys[i] - band + (ys[i] - mid) * 0.15);
  for (let i = N; i >= 0; i--) g.lineTo((i / N) * W, ys[i]);
  g.closePath();
  g.fillStyle = grad;
  g.fill();
  // glossy highlight just inside the lip
  g.beginPath(); g.moveTo(0, ys[0] - 7); for (let i = 0; i <= N; i++) g.lineTo((i / N) * W, ys[i] - 7);
  g.strokeStyle = `rgba(255, 250, 240, ${0.5 * fade})`;
  g.lineWidth = 3; g.lineCap = "round"; g.lineJoin = "round";
  g.stroke();
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a.toFixed(3)})`;
}

paint(oldL, "spring");
addEventListener("resize", () => { if (!busy) size(); });
document.fonts.ready.then(size);
