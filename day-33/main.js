// Day 33 · One Stroke Settings
// Every control on the card is painted as a single brush stroke. The brush
// is a core plus nine bristles; each bristle drops out where the brush runs
// dry, more towards the end of a stroke and more when Water is low. How thick
// the stroke is depends on how fast the brush moved: drag a slider slowly and
// that stretch of the stroke presses fat, flick it and it goes thin. Switches
// and checks animate with the same rule, so their slow parts are drawn slowly.
// Gold leaf turns every stroke that is switched on into gold.

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const LACQUER = "#17120f";
const PAD = 14; // canvas bleed around each control, so strokes can overshoot
const $ = (s) => document.querySelector(s);

/* ---------- Noise, easing ---------- */

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- Settings that change the brush itself ---------- */

const settings = { weight: 58, water: 35, gold: false };
const baseWidth = () => 4 + (settings.weight / 100) * 10;
const dryness = () => 0.62 - (settings.water / 100) * 0.5;
const wetness = () => settings.water / 100;

/* ---------- Gold leaf: a tile of crinkled leaf fragments ---------- */

const leaf = document.createElement("canvas");
{
  leaf.width = leaf.height = 120;
  const g = leaf.getContext("2d");
  g.fillStyle = "#c39a3e";
  g.fillRect(0, 0, 120, 120);
  for (let i = 0; i < 70; i++) {
    const x = hash(i * 3.1) * 120, y = hash(i * 7.7) * 120, w = 8 + hash(i * 1.9) * 26, h = 6 + hash(i * 5.3) * 20;
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, hash(i) < 0.5 ? "#f0d887" : "#a57a26");
    gr.addColorStop(1, hash(i + 9) < 0.5 ? "#d9b456" : "#8c6620");
    g.globalAlpha = 0.55;
    g.fillStyle = gr;
    g.save(); g.translate(x, y); g.rotate((hash(i * 2.3) - 0.5) * 0.6); g.fillRect(0, 0, w, h); g.restore();
  }
  g.globalAlpha = 0.35; g.strokeStyle = "#6e4f17"; g.lineWidth = 0.6;
  for (let i = 0; i < 30; i++) { g.beginPath(); g.moveTo(hash(i * 4.4) * 120, hash(i * 6.6) * 120); g.lineTo(hash(i * 8.8) * 120, hash(i * 9.9) * 120); g.stroke(); }
}

/* ---------- The brush ---------- */

// Turn a list of {x, y, w} control points into an even run of samples.
function resample(pts, step = 0.7) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t) });
    }
  }
  out.push({ ...pts[pts.length - 1] });
  return out;
}

// Paint samples[0..upto) as one stroke.
function paint(ctx, samples, { ink, alpha = 1, seed = 0, upto = samples.length, dry = dryness(), wet = wetness() }) {
  const n = samples.length;
  if (n < 2 || upto < 1) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ink === "gold" ? ctx.createPattern(leaf, "repeat") : ink;
  // Water bleeds a soft halo into the paper first.
  if (wet > 0.05) {
    ctx.globalAlpha = alpha * 0.07 * wet;
    ctx.beginPath();
    for (let i = 0; i < upto; i += 3) {
      const s = samples[i];
      const r = s.w * (0.62 + wet * 0.5);
      ctx.moveTo(s.x + r, s.y);
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.globalAlpha = alpha;
  }
  const B = 9;
  for (let b = -1; b < B; b++) {
    const core = b < 0;
    const off = core ? 0 : (b / (B - 1) - 0.5) * 0.84;
    ctx.beginPath();
    for (let i = 0; i < upto; i++) {
      const s = samples[i];
      const p = samples[Math.min(n - 1, i + 1)], q = samples[Math.max(0, i - 1)];
      let nx = -(p.y - q.y), ny = p.x - q.x;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      const along = i / n;
      if (core) {
        if (vnoise(i * 0.05 + seed) < dry * Math.pow(along, 3) * 0.9) continue;
      } else {
        const thr = dry * (0.18 + 0.82 * Math.pow(along, 1.3)) * (0.55 + Math.abs(off) * 1.5);
        if (vnoise(i * 0.09 + b * 17.3 + seed) < thr) continue;
      }
      const r = s.w * (core ? 0.3 : 0.19 * (0.8 + 0.4 * vnoise(i * 0.2 + b * 3.1)));
      const x = s.x + nx * off * s.w, y = s.y + ny * off * s.w;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();
}

// How many samples to show at progress p, where thick (slow) parts take longer.
function revealCount(samples, p) {
  if (p >= 1) return samples.length;
  if (!samples.T) {
    samples.T = [];
    let acc = 0;
    for (const s of samples) { acc += 0.4 + s.w; samples.T.push(acc); }
  }
  const goal = p * samples.T[samples.T.length - 1];
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (samples.T[m] < goal) lo = m + 1; else hi = m; }
  return lo;
}

/* ---------- Canvas helper ---------- */

function setupCanvas(cv) {
  const r = cv.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio, 2);
  cv.width = Math.round(r.width * dpr);
  cv.height = Math.round(r.height * dpr);
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: r.width, h: r.height };
}

/* ---------- Controls ---------- */

const controls = [];
let now = performance.now();
let running = false;
const anim = (dur, delay = 0) => ({ t0: (running ? now : (now = performance.now())) + delay * 1000, dur: reduceMotion ? 1 : dur * 1000 });
const progress = (a) => (a ? clamp((now - a.t0) / a.dur, 0, 1) : 1);
const onInk = () => (settings.gold ? "gold" : LACQUER);

function Toggle(input, i) {
  const cv = input.parentElement.querySelector("canvas");
  const c = { input, cv, seed: 11 + i * 7, a: anim(0.6, 0.25 + i * 0.18), fade: null, was: input.checked };
  c.layout = () => {
    Object.assign(c, setupCanvas(cv));
    const y = c.h / 2, x0 = PAD + 13, x1 = c.w - PAD - 13;
    const bw = baseWidth();
    c.track = resample([{ x: x0 - 4, y, w: bw * 0.3 }, { x: x1 + 4, y: y - 0.5, w: bw * 0.26 }]);
    // On: enter quickly, skim thin across the middle, slow down and press a fat knob.
    c.on = resample([
      { x: x0 - 3, y: y + 1, w: bw * 1.0 }, { x: lerp(x0, x1, 0.3), y: y - 0.6, w: bw * 0.62 },
      { x: lerp(x0, x1, 0.65), y: y - 0.4, w: bw * 0.58 }, { x: x1 - 3, y, w: bw * 1.6 },
      { x: x1 + 1, y: y + 0.8, w: bw * 2.2 }, { x: x1 + 2, y: y + 1.5, w: bw * 1.4 },
    ]);
    // Off: one press where the knob rests.
    c.off = resample([{ x: x0 - 3, y: y - 0.6, w: bw * 1.4 }, { x: x0, y: y + 0.4, w: bw * 2.2 }, { x: x0 + 2, y: y + 1, w: bw * 1.3 }]);
  };
  c.draw = () => {
    const { ctx } = c;
    ctx.clearRect(0, 0, c.w, c.h);
    paint(ctx, c.track, { ink: LACQUER, alpha: 0.26, seed: c.seed + 3, dry: 0.5, wet: 0 });
    if (c.fade) {
      const f = progress(c.fade);
      paint(ctx, c.fade.samples, { ink: c.fade.ink, alpha: 1 - f, seed: c.seed });
      if (f >= 1) c.fade = null;
    }
    const s = input.checked ? c.on : c.off;
    paint(ctx, s, { ink: input.checked ? onInk() : LACQUER, seed: c.seed, upto: revealCount(s, progress(c.a)) });
    return c.fade || progress(c.a) < 1;
  };
  input.addEventListener("change", () => {
    if (input.id === "gold") { settings.gold = input.checked; refreshAll(); }
    c.fade = { ...anim(0.28), samples: c.was ? c.on : c.off, ink: c.was ? (input.id === "gold" ? (input.checked ? LACQUER : "gold") : onInk()) : LACQUER };
    c.was = input.checked;
    c.a = anim(input.checked ? 0.55 : 0.25);
    wake();
  });
  return c;
}

function Slider(input, i) {
  const cv = input.parentElement.querySelector("canvas");
  // Pressure along the stroke, one entry per value step; starts as a natural stroke.
  const P = Array.from({ length: 101 }, (_, k) => 1.25 - Math.sin((k / 100) * Math.PI) * 0.45 + (vnoise(k * 0.08 + i * 9) - 0.5) * 0.2);
  const c = { input, cv, seed: 31 + i * 5, a: anim(0.9, 0.6 + i * 0.2), P, last: { v: +input.value, t: 0 } };
  c.layout = () => Object.assign(c, setupCanvas(cv));
  c.samples = () => {
    const v = +input.value, y = c.h / 2, x0 = PAD + 6, x1 = c.w - PAD - 6;
    const bw = baseWidth();
    const xv = lerp(x0, x1, v / 100);
    const pts = [];
    for (let k = 0; k <= v; k++) {
      // Smooth the pressure a little so a single fast event does not notch the stroke.
      const pk = (P[Math.max(0, k - 1)] + P[k] * 2 + P[Math.min(100, k + 1)]) / 4;
      pts.push({ x: lerp(x0, x1, k / 100), y: y + Math.sin(k * 0.06 + c.seed) * 1.2, w: bw * pk });
    }
    // The brush stops and presses where the value is.
    pts.push({ x: xv + 2, y: y + 0.6, w: bw * 2.0 }, { x: xv + 3, y: y + 1.4, w: bw * 1.2 });
    if (pts.length < 3) pts.unshift({ x: x0 - 2, y, w: bw * 1.4 });
    return resample(pts);
  };
  c.draw = () => {
    const { ctx } = c;
    ctx.clearRect(0, 0, c.w, c.h);
    const y = c.h / 2;
    paint(ctx, resample([{ x: PAD + 2, y: y + 0.5, w: baseWidth() * 0.26 }, { x: c.w - PAD - 2, y, w: baseWidth() * 0.22 }]), { ink: LACQUER, alpha: 0.24, seed: c.seed + 5, dry: 0.5, wet: 0 });
    const s = c.samples();
    paint(ctx, s, { ink: onInk(), seed: c.seed, upto: revealCount(s, progress(c.a)) });
    return progress(c.a) < 1;
  };
  input.addEventListener("pointerdown", () => { c.last = { v: +input.value, t: performance.now() }; });
  input.addEventListener("input", () => {
    const v = +input.value, t = performance.now();
    const dt = Math.max(8, t - (c.last.t || t - 16));
    const speed = Math.abs(v - c.last.v) / dt; // value steps per millisecond
    const f = clamp(1.95 - speed * 9, 0.3, 1.95);
    const [lo, hi] = [Math.min(v, c.last.v), Math.max(v, c.last.v)];
    for (let k = lo; k <= hi; k++) P[k] = lerp(P[k], f, 0.75);
    c.last = { v, t };
    if (input.id === "weight") settings.weight = v;
    if (input.id === "water") settings.water = v;
    c.a = null;
    if (input.id === "weight" || input.id === "water") refreshAll(); else wake();
  });
  return c;
}

function Box(input, i) {
  const cv = input.parentElement.querySelector("canvas");
  const c = { input, cv, seed: 51 + i * 13, a: anim(0.45, 1.2 + i * 0.15), fade: null };
  c.layout = () => {
    Object.assign(c, setupCanvas(cv));
    const o = PAD, s = c.w - PAD * 2, bw = baseWidth();
    // The box: one dry stroke round four sides.
    c.box = resample([
      { x: o + 1, y: o + 2, w: bw * 0.34 }, { x: o + s - 1, y: o + 1, w: bw * 0.3 }, { x: o + s, y: o + s - 1, w: bw * 0.3 },
      { x: o + 1, y: o + s, w: bw * 0.28 }, { x: o + 2, y: o + 3, w: bw * 0.22 },
    ]);
    // The tick: a slow heavy down stroke, a press at the corner, then a fast thin flick past the box.
    c.tick = resample([
      { x: o + 4, y: o + s * 0.5, w: bw * 0.7 }, { x: o + s * 0.36, y: o + s * 0.82, w: bw * 1.35 },
      { x: o + s * 0.42, y: o + s * 0.86, w: bw * 1.5 }, { x: o + s * 0.75, y: o + s * 0.3, w: bw * 0.6 },
      { x: o + s + 6, y: o - 8, w: bw * 0.12 },
    ]);
  };
  c.draw = () => {
    const { ctx } = c;
    ctx.clearRect(0, 0, c.w, c.h);
    paint(ctx, c.box, { ink: LACQUER, alpha: 0.42, seed: c.seed + 2, dry: 0.55, wet: 0, upto: revealCount(c.box, progress(c.boxA || (c.boxA = anim(0.5, 1.0 + i * 0.15)))) });
    if (c.fade) {
      const f = progress(c.fade);
      paint(ctx, c.tick, { ink: c.fade.ink, alpha: 1 - f, seed: c.seed });
      if (f >= 1) c.fade = null;
    }
    if (input.checked) paint(ctx, c.tick, { ink: onInk(), seed: c.seed, upto: revealCount(c.tick, progress(c.a)) });
    return c.fade || progress(c.a) < 1 || progress(c.boxA) < 1;
  };
  input.addEventListener("change", () => {
    if (!input.checked) c.fade = { ...anim(0.25), ink: onInk() };
    c.a = anim(0.42);
    wake();
  });
  return c;
}

// Save: an enso swept round the button, left open where the brush lifted.
const save = $("#save"), ensoCv = $("#enso");
const enso = { cv: ensoCv, a: null, hold: 0 };
enso.layout = () => Object.assign(enso, setupCanvas(ensoCv));
enso.draw = () => {
  const { ctx } = enso;
  ctx.clearRect(0, 0, enso.w, enso.h);
  if (!enso.a) return false;
  const bw = baseWidth();
  const cx = enso.w / 2, cy = enso.h / 2, rx = enso.w / 2 - 10, ry = enso.h / 2 - 9;
  if (!enso.samples || enso.bw !== bw) {
    const pts = [];
    for (let k = 0; k <= 60; k++) {
      const u = k / 60, ang = -1.9 + u * Math.PI * 1.86;
      const wob = 1 + (vnoise(u * 5) - 0.5) * 0.06;
      pts.push({ x: cx + Math.cos(ang) * rx * wob, y: cy + Math.sin(ang) * ry * wob, w: bw * (u < 0.08 ? lerp(1.1, 1.7, u / 0.08) : lerp(1.7, 0.18, Math.pow((u - 0.08) / 0.92, 1.4))) });
    }
    enso.samples = resample(pts);
    enso.bw = bw;
  }
  const p = progress(enso.a);
  const fadeOut = clamp((now - enso.a.t0 - enso.a.dur - 1400) / 500, 0, 1);
  paint(ctx, enso.samples, { ink: onInk(), seed: 77, upto: revealCount(enso.samples, p), alpha: 1 - fadeOut });
  if (fadeOut >= 1) { enso.a = null; save.textContent = "Save"; return false; }
  return true;
};
save.addEventListener("click", () => {
  enso.a = anim(0.7);
  save.textContent = "Saved";
  wake();
});

/* ---------- Paper texture: pale fibres pressed into the celadon ---------- */

function paperTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 360;
  const g = c.getContext("2d");
  for (let i = 0; i < 380; i++) {
    const x = hash(i * 1.3) * 360, y = hash(i * 2.7) * 360, l = 6 + hash(i * 3.9) * 26, a = hash(i * 4.1) * Math.PI;
    g.strokeStyle = hash(i * 5.5) < 0.6 ? `rgb(255 255 250 / ${0.18 + hash(i) * 0.25})` : `rgb(90 120 96 / ${0.06 + hash(i) * 0.08})`;
    g.lineWidth = 0.5 + hash(i * 6.1) * 0.9;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5 - 2, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  return c.toDataURL();
}
$(".card").style.backgroundImage = `url(${paperTexture()})`;

/* ---------- Wiring and the frame loop ---------- */

document.querySelectorAll(".toggle input").forEach((el, i) => controls.push(Toggle(el, i)));
document.querySelectorAll(".slider input").forEach((el, i) => controls.push(Slider(el, i)));
document.querySelectorAll(".box input").forEach((el, i) => controls.push(Box(el, i)));
controls.push(enso);

function refreshAll() { controls.forEach((c) => c.layout()); wake(); }
function wake() { if (!running) { running = true; requestAnimationFrame(tick); } }
function tick(t) {
  now = t;
  let more = false;
  for (const c of controls) if (c.draw()) more = true;
  if (more) requestAnimationFrame(tick); else running = false;
}

addEventListener("resize", refreshAll);
document.fonts.ready.then(() => { now = performance.now(); controls.forEach((c) => { c.layout(); if (c.a) c.a.t0 = now + (c.a.t0 - controls.t0 || 0); }); wake(); });
controls.t0 = now;
