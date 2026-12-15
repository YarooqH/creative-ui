// How a Zipper Works: a pinned SVG zipper driven by scroll position.
// The slider's height is keyframed against the story steps; teeth above it
// splay into a Y and teeth below it sit locked, so scrolling closes the
// zipper tooth by tooth. Callouts and a close-up inset follow the steps.

const NS = "http://www.w3.org/2000/svg";
const svg = document.getElementById("dia");
const gT = document.getElementById("tapes"), gTeeth = document.getElementById("teeth");
const gStops = document.getElementById("stops"), gSlider = document.getElementById("slider");
const gLead = document.getElementById("leaders"), gInset = document.getElementById("inset");
const labelsEl = document.getElementById("labels");
const steps = [...document.querySelectorAll(".step")];

svg.setAttribute("viewBox", "0 0 600 820");
const CX = 300;             // centre line of the zipper
const HALF = 12;            // tape inner edge sits this far from the centre when closed
const TAPE = 46;            // tape width
const MAXD = 80;            // how far each half splays when fully open
const P = 22;               // tooth pitch
const Y0 = 96, Y1 = 742;    // first and last tooth
const S_BOT = 716, S_TOP = 112; // slider centre at s = 0 and s = 1

const C = { navy: "#1b2440", ink: "#10162b", navy2: "#3a4566", mustard: "#d6a21f", mustardD: "#a07614", paper: "#eee8d9", paper2: "#e3dcc9" };

const el = (tag, attrs, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.append(n);
  return n;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------- build ---------- */
const tapeL = el("path", { fill: C.navy }, gT);
const tapeR = el("path", { fill: C.navy }, gT);

const TOOTH = "M -4 -6.5 H 16 A 6.5 6.5 0 0 1 16 6.5 H -4 Z";
const teeth = [];
for (let y = Y0, i = 0; y <= Y1; y += P / 2, i++) {
  const side = i % 2 ? 1 : -1; // -1 left row, 1 right row
  const g = el("g", {}, gTeeth);
  el("path", { d: TOOTH, fill: C.mustard, stroke: C.mustardD, "stroke-width": 1.2 }, g);
  el("circle", { cx: 15, cy: 0, r: 2.6, fill: C.mustardD }, g);
  teeth.push({ y, side, g });
}

const stopL = el("rect", { width: 14, height: 12, rx: 2, fill: C.mustard, stroke: C.mustardD, "stroke-width": 1.2 }, gStops);
const stopR = el("rect", { width: 14, height: 12, rx: 2, fill: C.mustard, stroke: C.mustardD, "stroke-width": 1.2 }, gStops);
const BOT_Y = 756;
el("rect", { x: CX - 26, y: BOT_Y - 10, width: 52, height: 22, rx: 4, fill: C.mustard, stroke: C.mustardD, "stroke-width": 1.4 }, gStops);

// slider: a Y channel, wide where the rows come in, narrow where they leave
const sl = el("g", {}, gSlider);
el("path", { d: "M -62 -40 Q -64 -46 -56 -46 H 56 Q 64 -46 62 -40 L 34 30 Q 30 38 22 38 H -22 Q -30 38 -34 30 Z", fill: C.ink }, sl);
el("path", { d: "M -46 -46 L -14 14 M 46 -46 L 14 14", stroke: C.navy2, "stroke-width": 3, "stroke-linecap": "round", fill: "none" }, sl);
el("path", { d: "M -8 -46 L 0 -30 L 8 -46 Z", fill: C.mustard }, sl); // the wedge
const tab = el("g", {}, sl);
el("rect", { x: -17, y: 22, width: 34, height: 88, rx: 14, fill: C.ink, stroke: C.mustard, "stroke-width": 2.5 }, tab);
el("rect", { x: -7, y: 82, width: 14, height: 18, rx: 6, fill: C.paper }, tab);

// close-up inset: side profile of teeth nesting
const INS = { x: 500, y: 300, r: 100 };
el("clipPath", { id: "insClip" }, gInset).append(el("circle", { cx: INS.x, cy: INS.y, r: INS.r }));
const insWrap = el("g", { opacity: 0 }, gInset);
el("circle", { cx: INS.x, cy: INS.y, r: INS.r, fill: C.paper2 }, insWrap);
const insBody = el("g", { "clip-path": "url(#insClip)" }, insWrap);
el("circle", { cx: INS.x, cy: INS.y, r: INS.r, fill: "none", stroke: C.navy, "stroke-width": 2.5 }, insWrap);
const PROF = "M -86 -9 H -18 A 6 6 0 0 1 -6 -9 H 0 Q 6 -9 6 -3 V 3 Q 6 9 0 9 H -6 A 6 6 0 0 0 -18 9 H -86 Z";
const prof = [];
for (let k = 0; k < 6; k++) {
  const side = k % 2 ? 1 : -1;
  const g = el("g", {}, insBody);
  el("path", { d: PROF, fill: C.mustard, stroke: C.mustardD, "stroke-width": 1.4 }, g);
  prof.push({ k, side, g });
}
const insNote = el("g", { "font-family": "Libre Franklin", "font-weight": 600, "font-size": 13, fill: C.navy }, insWrap);
const noteBump = el("text", { x: INS.x - 20, y: INS.y - 50, "text-anchor": "middle" }, insNote);
noteBump.textContent = "bump";
const noteHollow = el("text", { x: INS.x - 20, y: INS.y + 62, "text-anchor": "middle" }, insNote);
noteHollow.textContent = "hollow";

// callouts: a leader line in the SVG plus an HTML label beside the figure
const LABEL_X = 176;
const CALLS = [
  { step: 1, title: "Tape", sub: "woven, one per side", at: () => [CX - HALF - dxAt(420) - TAPE * 0.6, 420] },
  { step: 1, title: "Teeth", sub: "half a pitch apart", at: () => [CX - HALF - dxAt(300) + 8, 300] },
  { step: 2, title: "One tooth", sub: "seen close up, right", at: () => [CX - HALF - dxAt(HL_Y) + 10, HL_Y] },
  { step: 3, title: "Slider", sub: "a Y-shaped channel", at: () => [CX - 40, sy - 20] },
  { step: 3, title: "Pull tab", at: () => [CX - 16, sy + 90] },
  { step: 4, title: "Locked chain", sub: "leaves the slider", at: () => [CX - 8, sy + 150] },
  { step: 5, title: "Top stops", at: () => [CX - HALF - dxAt(80) - 8, 80] },
  { step: 5, title: "Bottom stop", at: () => [CX - 26, BOT_Y] },
  { step: 6, title: "Wedge", sub: "splits the chain", at: () => [CX, sy - 40] },
];
for (const c of CALLS) {
  c.line = el("line", { stroke: C.navy, "stroke-width": 1.4, opacity: 0 }, gLead);
  c.dot = el("circle", { r: 4, fill: C.navy, opacity: 0 }, gLead);
  c.lab = document.createElement("div");
  c.lab.className = "label left";
  c.lab.innerHTML = c.title + (c.sub ? `<small>${c.sub}</small>` : "");
  labelsEl.append(c.lab);
}

/* ---------- state ---------- */
let sy = S_BOT;            // slider centre (svg y)
let sTarget = 0, s = 0;    // 0 open at the bottom, 1 closed at the top
let insA = 0, insTarget = 0, insOn = 0, insOnT = 0;
let active = 0;
const HL_Y = Y0 + P * 9;   // highlighted tooth for step 2

// how far a half has splayed at height y
function dxAt(y) {
  const d = sy + 8 - y;
  return d <= 0 ? 0 : MAXD * (1 - Math.exp(-d / 120));
}
function slopeAt(y) {
  const d = sy + 8 - y;
  return d <= 0 ? 0 : (MAXD / 120) * Math.exp(-d / 120);
}

function scrollT() {
  const mid = innerHeight * (innerWidth <= 820 ? 0.8 : 0.5);
  for (let i = 0; i < steps.length; i++) {
    const r = steps[i].getBoundingClientRect();
    if (mid < r.bottom || i === steps.length - 1) return i + clamp((mid - r.top) / r.height, 0, 1);
  }
  return 0;
}
// slider keyframes across the story
const KEYS = [[0, 0], [3, 0], [4, 0.5], [5, 1], [6, 1], [7, 0.42], [8, 0.42]];
function sliderAt(t) {
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [t0, v0] = KEYS[i], [t1, v1] = KEYS[i + 1];
    if (t <= t1) return lerp(v0, v1, ease(clamp((t - t0) / (t1 - t0), 0, 1)));
  }
  return KEYS[KEYS.length - 1][1];
}

function draw() {
  sy = lerp(S_BOT, S_TOP, s);
  // tapes
  const L = [], R = [];
  for (let y = 70; y <= 772; y += 6) {
    const d = dxAt(y);
    L.push([CX - HALF - d, y]);
    R.push([CX + HALF + d, y]);
  }
  const path = (pts, dir) => {
    let a = `M ${pts[0][0]} ${pts[0][1]}`;
    for (const [x, y] of pts) a += ` L ${x.toFixed(1)} ${y}`;
    for (let i = pts.length - 1; i >= 0; i--) a += ` L ${(pts[i][0] + dir * TAPE).toFixed(1)} ${pts[i][1]}`;
    return a + " Z";
  };
  tapeL.setAttribute("d", path(L, -1));
  tapeR.setAttribute("d", path(R, 1));
  // teeth
  for (const t of teeth) {
    const d = dxAt(t.y), a = (Math.atan(slopeAt(t.y)) * 180) / Math.PI;
    const x = CX + t.side * (HALF + d);
    const rot = t.side < 0 ? a : -a;
    t.g.setAttribute("transform", `translate(${x.toFixed(2)} ${t.y}) rotate(${rot.toFixed(2)}) scale(${-t.side} 1)`);
    const hl = active === 2 ? (Math.abs(t.y - HL_Y) < 1 ? 1 : 0.3) : 1;
    t.g.setAttribute("opacity", hl);
  }
  stopL.setAttribute("x", CX - HALF - dxAt(80) - 14); stopL.setAttribute("y", 78);
  stopR.setAttribute("x", CX + HALF + dxAt(80)); stopR.setAttribute("y", 78);
  sl.setAttribute("transform", `translate(${CX} ${sy.toFixed(2)})`);

  // inset: teeth slide in from both sides, one after another
  insWrap.setAttribute("opacity", insOn.toFixed(3));
  for (const p of prof) {
    const k = clamp(insA * 8 - p.k * 1.1, 0, 1);
    const e = ease(k);
    const off = (1 - e) * 46, rot = (1 - e) * 22;
    const y = INS.y + (p.k - 2.5) * 18 + (1 - e) * 4;
    p.g.setAttribute("transform", `translate(${(INS.x - p.side * 12 + p.side * off).toFixed(2)} ${y.toFixed(2)}) rotate(${(-p.side * rot).toFixed(2)}) scale(${p.side > 0 ? -1 : 1} 1)`);
  }
  insNote.setAttribute("opacity", active === 2 ? 1 : 0);

  // callouts
  const box = labelsEl.getBoundingClientRect();
  const m = svg.getScreenCTM();
  const toPx = (x, y) => [m.a * x + m.e - box.left, m.d * y + m.f - box.top];
  for (const c of CALLS) {
    const on = c.step === active;
    const [px, py] = c.at();
    const ly = clamp(py, 40, 790);
    c.line.setAttribute("x1", LABEL_X); c.line.setAttribute("y1", ly);
    c.line.setAttribute("x2", px); c.line.setAttribute("y2", py);
    c.dot.setAttribute("cx", px); c.dot.setAttribute("cy", py);
    c.line.setAttribute("opacity", on ? 1 : 0);
    c.dot.setAttribute("opacity", on ? 1 : 0);
    const [hx, hy] = toPx(LABEL_X - 6, ly);
    c.lab.style.left = `${hx.toFixed(1)}px`;
    c.lab.style.top = `${hy.toFixed(1)}px`;
    c.lab.classList.toggle("on", on);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = scrollT();
  const a = clamp(Math.floor(t), 0, steps.length - 1);
  if (a !== active) {
    active = a;
    steps.forEach((s, i) => s.classList.toggle("on", i === a));
  }
  sTarget = sliderAt(t);
  insOnT = active === 2 || active === 4 ? 1 : 0;
  insTarget = active === 4 ? clamp((t - 4) * 1.6, 0, 1) : active > 4 ? 1 : 0;
  const k = 1 - Math.exp(-dt * 9);
  s += (sTarget - s) * k;
  insA += (insTarget - insA) * k;
  insOn += (insOnT - insOn) * k;
  draw();
  requestAnimationFrame(frame);
}
steps[0].classList.add("on");
document.fonts.ready.then(() => requestAnimationFrame(frame));
