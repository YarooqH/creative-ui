// Metamorphosis: one outline that scroll morphs from egg to caterpillar to
// chrysalis to monarch. Every stage is a star-shaped outline sampled at the same
// N angles from its centre, so any two stages blend point by point.

const $ = (id) => document.getElementById(id);
const N = 200;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/* ---------- palette per stage ---------- */

const STAGES = [
  { bg: "#f4ecd6", fg: "#23361f", fg2: "#46583f", fill: "#fbf6e6", rim: "#23361f", rimW: 2.5 },
  { bg: "#dbe7c4", fg: "#1f321b", fg2: "#3a4d34", fill: "#f7f0da", rim: "#1f2a1c", rimW: 2.5 },
  { bg: "#a9c793", fg: "#172614", fg2: "#22351e", fill: "#7fb069", rim: "#4f7d40", rimW: 2 },
  { bg: "#1f3524", fg: "#f4ecd6", fg2: "#dcd3b8", fill: "#ec7a1c", rim: "#17140f", rimW: 11 },
];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(",")})`; };

/* ---------- the four outlines: r(theta), theta clockwise from up ---------- */

function ellipseR(th, a, b) {
  const s = Math.sin(th), c = Math.cos(th);
  return 1 / Math.sqrt((s / a) ** 2 + (c / b) ** 2);
}

// Distance from the centre to the zero of a signed distance function along a ray.
function rayToSdf(th, sdf, hi) {
  const dx = Math.sin(th), dy = -Math.cos(th);
  // walk in from outside so a bumpy outline always gives its outermost edge
  let lo = hi;
  while (lo > 0 && sdf(dx * lo, dy * lo) >= 0) lo -= 2;
  hi = lo + 2;
  lo = Math.max(0, lo);
  for (let i = 0; i < 12; i++) {
    const m = (lo + hi) / 2;
    if (sdf(dx * m, dy * m) < 0) lo = m; else hi = m;
  }
  return lo;
}

const shapes = [
  { // egg: tall, a little narrower at the top
    cx: 200, cy: 236,
    r: (th) => ellipseR(th, 30, 44) * (1 - 0.1 * Math.cos(th)),
  },
  { // caterpillar: a segmented stadium with a hump that travels along it
    cx: 200, cy: 236,
    r: (th, t) => rayToSdf(th, (x, y) => {
      const hump = 9 * Math.max(0, Math.sin(x * 0.034 - t * 2.6)) ** 3;
      const seg = 2.2 * Math.cos(x * 0.24);
      const yy = y + hump;
      const px = Math.max(0, Math.abs(x) - 108);
      return Math.hypot(px, yy) - (27 + seg);
    }, 200),
  },
  { // chrysalis: hanging pod, fuller above the middle
    cx: 200, cy: 198,
    r: (th) => ellipseR(th, 40, 66) * (1 + 0.1 * Math.cos(th)) * (1 - 0.06 * Math.cos(2 * th)),
  },
  { // monarch: four lobes and a narrow waist
    cx: 200, cy: 196,
    r: (th) => {
      const lobe = (c, A, w) => A * Math.exp(-((angDiff(th, c) / w) ** 2));
      const d = Math.PI / 180;
      return 14 +
        lobe(56 * d, 158, 33 * d) + lobe(-56 * d, 158, 33 * d) +
        lobe(134 * d, 112, 27 * d) + lobe(-134 * d, 112, 27 * d) +
        lobe(98 * d, 40, 18 * d) + lobe(-98 * d, 40, 18 * d);
    },
  },
];

/* ---------- static decorations ---------- */

const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.append(e);
  return e;
};

// egg ribs
const ridges = $("ridges");
for (let x = -26; x <= 26; x += 6.5) {
  el("path", { d: `M${200 + x * 0.55} 186 Q${200 + x * 1.25} 236 ${200 + x} 282`, stroke: "#23361f", "stroke-width": 1.1, fill: "none", opacity: 0.45 }, ridges);
}

// caterpillar bands
const stripes = $("stripes");
for (let x = 70; x < 330; x += 19) {
  el("rect", { x, y: 150, width: 7, height: 140, fill: "#1f2a1c" }, stripes);
  el("rect", { x: x + 10, y: 150, width: 3.5, height: 140, fill: "#f2a43c" }, stripes);
}

// chrysalis seam: a band with gold-orange beads, and soft ridges
const seam = el("g", {}, $("dots"));
el("path", { d: "M156 158 Q200 170 244 158", stroke: "#1f3a1a", "stroke-width": 3, fill: "none" }, seam);
for (let i = 0; i < 9; i++) {
  const x = 164 + i * 9, y = 160 + Math.sin((i / 8) * Math.PI) * 6;
  el("circle", { cx: x, cy: y, r: 2.6, fill: "#f2a43c" }, seam);
}
el("circle", { cx: 200, cy: 130, r: 4, fill: "#1f3a1a" }, seam);
for (const [x, y] of [[176, 230], [224, 230], [200, 246]]) el("circle", { cx: x, cy: y, r: 2.2, fill: "#f2a43c" }, seam);

// monarch veins (clipped) and white rim dots
const veins = $("veins");
const vd = Math.PI / 180;
for (const s of [1, -1]) {
  for (const [a, len] of [[30, 150], [48, 175], [66, 175], [84, 150], [112, 120], [130, 125], [148, 110]]) {
    const th = s * a * vd;
    const x2 = 200 + Math.sin(th) * len, y2 = 196 - Math.cos(th) * len;
    const mx = 200 + Math.sin(th + s * 0.12) * len * 0.5, my = 196 - Math.cos(th + s * 0.12) * len * 0.5;
    el("path", { d: `M200 196 Q${mx} ${my} ${x2} ${y2}`, stroke: "#17140f", "stroke-width": 3.4, fill: "none" }, veins);
  }
}
const spots = el("g", {}, $("dots"));
const spotList = [];
for (let k = 0; k < 44; k++) {
  const th = -Math.PI + (k + 0.5) * (TAU / 44);
  if (Math.abs(Math.sin(th)) < 0.25) continue;
  spotList.push({ th, c: el("circle", { r: k % 2 ? 2.4 : 3.4, fill: "#fbf6e6" }, spots) });
}

// details: monarch body + antennae, caterpillar head + filaments
const details = $("details");
const mBody = el("g", {}, details);
el("ellipse", { cx: 200, cy: 204, rx: 7.5, ry: 46, fill: "#17140f" }, mBody);
el("circle", { cx: 200, cy: 156, r: 8, fill: "#17140f" }, mBody);
el("path", { d: "M197 150 Q186 118 172 104 M203 150 Q214 118 228 104", stroke: "#17140f", "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" }, mBody);
el("circle", { cx: 172, cy: 104, r: 3.6, fill: "#17140f" }, mBody);
el("circle", { cx: 228, cy: 104, r: 3.6, fill: "#17140f" }, mBody);
const cBits = el("g", {}, details);
const head = el("circle", { r: 15, fill: "#1f2a1c" }, cBits);
const feelers = el("path", { stroke: "#1f2a1c", "stroke-width": 3, fill: "none", "stroke-linecap": "round" }, cBits);

// leaf
const LEAF = "M50 0 C110 -34 260 -40 350 0 C260 40 110 34 50 0 Z";
$("leaf-shape").setAttribute("d", LEAF);
$("leaf-vein").setAttribute("d", "M40 0 L350 0 M120 0 L150 -20 M180 0 L210 -24 M240 0 L270 -22 M120 0 L150 20 M180 0 L210 24 M240 0 L270 22");

/* ---------- frame ---------- */

const shapeEl = $("shape"), clipEl = $("clip-path"), rimEl = $("rim");
const creature = $("creature"), leaf = $("leaf"), silk = $("silk");
const root = document.documentElement;

let target = 0, stage = 0, last = 0;
function readScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  target = max > 0 ? (scrollY / max) * 3 : 0;
}
addEventListener("scroll", readScroll, { passive: true });
addEventListener("resize", readScroll);

const pts = new Array(N);
function frame(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  const t = now / 1000;
  stage += (target - stage) * (1 - Math.exp(-dt * 7));
  const i0 = clamp(Math.floor(stage), 0, 2);
  const f = smooth(0.12, 0.88, stage - i0);
  const a = shapes[i0], b = shapes[i0 + 1];
  // weight of each stage, used for decorations
  const w = [0, 0, 0, 0];
  w[i0] = 1 - f; w[i0 + 1] = f;
  if (stage >= 3) { w.fill(0); w[3] = 1; }
  const wob = Math.sin(Math.PI * f) * 5;

  const cx = lerp(a.cx, b.cx, f), cy = lerp(a.cy, b.cy, f);
  let d = "";
  for (let k = 0; k < N; k++) {
    const th = (k / N) * TAU;
    const r = lerp(a.r(th, t), b.r(th, t), f) + wob * Math.sin(th * 6 + t * 2.4);
    // egg breathes a little before it hatches
    const breathe = 1 + w[0] * 0.015 * Math.sin(t * 2.2);
    const x = cx + Math.sin(th) * r * breathe, y = cy - Math.cos(th) * r * breathe;
    pts[k] = [x, y];
    d += (k ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }
  d += "Z";
  shapeEl.setAttribute("d", d);
  clipEl.setAttribute("d", d);
  rimEl.setAttribute("d", d);

  // colours
  const A = STAGES[i0], B = STAGES[i0 + 1];
  const cf = smooth(0.25, 0.75, stage - i0);
  shapeEl.setAttribute("fill", mix(A.fill, B.fill, f));
  rimEl.setAttribute("stroke", mix(A.rim, B.rim, f));
  rimEl.setAttribute("stroke-width", lerp(A.rimW, B.rimW, f * f));
  root.style.setProperty("--bg", mix(A.bg, B.bg, cf));
  root.style.setProperty("--fg", cf > 0.5 ? B.fg : A.fg);
  root.style.setProperty("--fg-2", cf > 0.5 ? B.fg2 : A.fg2);

  // decorations follow their stage's weight
  const sharp = (v) => smooth(0.55, 1, v);
  ridges.setAttribute("opacity", sharp(w[0]));
  stripes.setAttribute("opacity", sharp(w[1]));
  seam.setAttribute("opacity", sharp(w[2]));
  veins.setAttribute("opacity", sharp(w[3]));
  spots.setAttribute("opacity", sharp(w[3]));
  mBody.setAttribute("opacity", sharp(w[3]));
  cBits.setAttribute("opacity", sharp(w[1]));
  for (const s of spotList) {
    const r = shapes[3].r(s.th) - 9;
    s.c.setAttribute("cx", (200 + Math.sin(s.th) * r).toFixed(1));
    s.c.setAttribute("cy", (196 - Math.cos(s.th) * r).toFixed(1));
  }
  // caterpillar head at the right end, filaments at both ends
  const hx = 200 + 124, hy = 236 - 9 * Math.max(0, Math.sin(124 * 0.034 - t * 2.6)) ** 3;
  head.setAttribute("cx", hx); head.setAttribute("cy", hy + 2);
  const fl = Math.sin(t * 3) * 4;
  feelers.setAttribute("d", `M${hx - 8} ${hy - 22} q-6 -18 ${-14 + fl} -26 M${hx - 2} ${hy - 24} q2 -18 ${8 + fl} -24 M86 214 q-10 -14 ${-22 - fl} -16 M92 212 q-4 -16 ${-10 - fl} -24`);

  // whole-body motion: chrysalis sways from its silk, the monarch flaps and bobs
  const sway = Math.sin(t * 1.1) * 0.05 * w[2];
  const flap = lerp(1, 0.42 + 0.58 * Math.abs(Math.cos(t * 2.4)), w[3]);
  const bob = Math.sin(t * 2.4 * 2) * 5 * w[3] - w[3] * 10;
  creature.setAttribute("transform",
    `rotate(${(sway * 180) / Math.PI} 200 86) translate(0 ${bob.toFixed(2)}) translate(200 0) scale(${flap.toFixed(3)} 1) translate(-200 0)`);

  // leaf: under the egg and caterpillar, overhead for the chrysalis, gone for the monarch
  const LY = [284, 276, 62, 30], LO = [1, 1, 1, 0];
  let ly = lerp(LY[i0], LY[i0 + 1], f);
  let lo = lerp(LO[i0], LO[i0 + 1], i0 === 2 ? smooth(0.3, 0.8, f) : f);
  if (i0 === 1) {
    // the leaf fades out below and back in above, so it never cuts through the body
    ly = f < 0.5 ? LY[1] + f * 20 : LY[2] - (1 - f) * 20;
    lo = Math.abs(1 - 2 * f) ** 0.7;
  }
  leaf.setAttribute("transform", `translate(0 ${ly.toFixed(1)})`);
  leaf.setAttribute("opacity", lo.toFixed(3));
  $("leaf-shape").setAttribute("fill", "#5e8f4c");
  $("leaf-vein").setAttribute("stroke", "#3f6b31");
  $("leaf-vein").setAttribute("stroke-width", 2);
  const silkTop = 82, silkBot = 198 - shapes[2].r(0) + 2;
  silk.setAttribute("d", `M200 ${silkTop} L200 ${silkBot}`);
  silk.setAttribute("stroke", "#e9e1c8");
  silk.setAttribute("stroke-width", 3);
  silk.setAttribute("opacity", sharp(w[2]));

  requestAnimationFrame(frame);
}

readScroll();
requestAnimationFrame(frame);
