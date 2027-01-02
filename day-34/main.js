// Day 34 · Black-Figure Odyssey
// An amphora turned on a lathe (LatheGeometry from a smoothed profile, resampled
// so texture rows follow arc length) and painted in code: glaze-black foot, rays,
// a frieze of six episodes, a meander, shoulder tongues and a black neck. The
// figures are black silhouettes with incised lines scratched back to the clay,
// as black-figure painters did. Scrolling turns the pot so each episode comes
// round to the front and rests there while its caption shows.

import * as THREE from "three";

const canvas = document.getElementById("vase");
const track = document.getElementById("track");
const title = document.querySelector(".title");
const items = [...document.querySelectorAll("#episodes li")];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const CLAY = "#d0703f", GLAZE = "#1b1512";

/* ---------- The profile: radius against height, then evenly resampled ---------- */

const raw = [
  [0.001, 0], [0.3, 0], [0.31, 0.045], [0.25, 0.09], [0.19, 0.17], [0.2, 0.25],
  [0.33, 0.4], [0.5, 0.64], [0.6, 0.86], [0.625, 1.02], [0.6, 1.2], [0.5, 1.38],
  [0.33, 1.53], [0.235, 1.63], [0.215, 1.78], [0.235, 1.94], [0.3, 2.02], [0.31, 2.06], [0.26, 2.08], [0.21, 2.06],
];
const curve = new THREE.SplineCurve(raw.map(([r, y]) => new THREE.Vector2(r, y)));
const N = 220;
const profile = curve.getSpacedPoints(N); // even arc length, so v = index / N
const arcAt = (y) => { // fraction of arc length where the outside surface reaches height y
  for (let i = 1; i < profile.length; i++) if (profile[i].y >= y) {
    const a = profile[i - 1], b = profile[i];
    return (i - 1 + (y - a.y) / (b.y - a.y || 1)) / N;
  }
  return 1;
};

/* ---------- The painting ---------- */

const TW = 3072;
const arcLen = curve.getLength();
const TH = Math.round((TW / (Math.PI * 2 * 0.6)) * arcLen / 64) * 64; // about square texels on the belly
const tex = document.createElement("canvas");
tex.width = TW; tex.height = TH;
const g = tex.getContext("2d");
const Y = (y) => (1 - arcAt(y)) * TH; // world height → canvas row

let seed = 34;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function clayGround() {
  g.fillStyle = CLAY;
  g.fillRect(0, 0, TW, TH);
  // the clay is never flat: soft wheel rings and a little mottling
  for (let i = 0; i < 260; i++) {
    const y = rand() * TH;
    g.fillStyle = rand() < 0.5 ? "rgb(255 200 160 / 0.05)" : "rgb(120 50 20 / 0.05)";
    g.fillRect(0, y, TW, 1 + rand() * 4);
  }
}
const black = () => { g.fillStyle = GLAZE; g.strokeStyle = GLAZE; };
const incise = (w = 2) => { g.strokeStyle = CLAY; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; };
function band(y0, y1) { black(); g.fillRect(0, Y(y1), TW, Y(y0) - Y(y1)); }
function line(y, w = 6) { black(); g.fillRect(0, Y(y) - w / 2, TW, w); }

function rays(y0, y1) {
  const top = Y(y1), bot = Y(y0), n = 48, w = TW / n;
  black();
  for (let i = 0; i < n; i++) {
    g.beginPath(); g.moveTo(i * w + 4, bot); g.lineTo(i * w + w / 2, top); g.lineTo(i * w + w - 4, bot); g.fill();
  }
}
function meander(y0, y1) {
  const top = Y(y1), h = Y(y0) - top, u = h / 5, cell = u * 5;
  black(); g.lineWidth = u * 0.8; g.lineCap = "square";
  for (let x = 0; x < TW; x += cell) {
    g.beginPath();
    g.moveTo(x, top + h - u * 0.5);
    g.lineTo(x, top + u * 0.5); g.lineTo(x + u * 4, top + u * 0.5); g.lineTo(x + u * 4, top + u * 3.5);
    g.lineTo(x + u * 2, top + u * 3.5); g.lineTo(x + u * 2, top + u * 2); g.stroke();
    g.beginPath(); g.moveTo(x, top + h - u * 0.5); g.lineTo(x + cell, top + h - u * 0.5); g.stroke();
  }
}
function tongues(y0, y1) {
  const top = Y(y1), bot = Y(y0), n = 40, w = TW / n;
  for (let i = 0; i < n; i++) {
    black();
    g.beginPath();
    g.moveTo(i * w + 5, top);
    g.lineTo(i * w + 5, bot - w * 0.45);
    g.quadraticCurveTo(i * w + w / 2, bot + w * 0.15, i * w + w - 5, bot - w * 0.45);
    g.lineTo(i * w + w - 5, top);
    g.fill();
  }
}

/* ---------- Black-figure people and things (panel coordinates) ---------- */

function person(x, gy, s, { arms = [-0.4, 0.5], stride = 18, dress = false, kneel = false, head = "man" } = {}) {
  black();
  const hy = gy - 128 * s;
  if (head === "pig") { g.beginPath(); g.ellipse(x + 4 * s, hy, 13 * s, 9 * s, 0.2, 0, Math.PI * 2); g.fill(); g.fillRect(x + 14 * s, hy - 2 * s, 7 * s, 7 * s); }
  else { g.beginPath(); g.arc(x, hy, 10 * s, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x + 7 * s, hy + 2 * s); g.lineTo(x + 6 * s, hy + 16 * s); g.lineTo(x - 2 * s, hy + 8 * s); g.fill(); }
  // torso: broad shoulders tapering to a narrow waist
  g.beginPath(); g.moveTo(x - 24 * s, gy - 112 * s); g.lineTo(x + 24 * s, gy - 112 * s); g.lineTo(x + 4 * s, gy - 66 * s); g.lineTo(x - 4 * s, gy - 66 * s); g.fill();
  g.lineCap = "round";
  if (dress) {
    g.beginPath(); g.moveTo(x - 6 * s, gy - 70 * s); g.lineTo(x + 6 * s, gy - 70 * s); g.lineTo(x + 22 * s, gy); g.lineTo(x - 22 * s, gy); g.fill();
    incise(2); for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * 2 * s, gy - 60 * s); g.lineTo(x + k * 8 * s, gy - 4 * s); g.stroke(); }
    black();
  } else if (kneel) {
    g.lineWidth = 10 * s;
    g.beginPath(); g.moveTo(x, gy - 66 * s); g.lineTo(x + 26 * s, gy - 34 * s); g.lineTo(x + 30 * s, gy); g.stroke();
    g.beginPath(); g.moveTo(x, gy - 66 * s); g.lineTo(x - 18 * s, gy - 22 * s); g.lineTo(x - 46 * s, gy - 4 * s); g.stroke();
  } else {
    g.lineWidth = 10 * s;
    g.beginPath(); g.moveTo(x, gy - 66 * s); g.lineTo(x - stride * 0.6 * s, gy - 30 * s); g.lineTo(x - stride * s, gy); g.stroke();
    g.beginPath(); g.moveTo(x, gy - 66 * s); g.lineTo(x + stride * 0.6 * s, gy - 30 * s); g.lineTo(x + stride * s, gy); g.stroke();
  }
  g.lineWidth = 7 * s;
  for (const [i, a] of arms.entries()) {
    const sx = x + (i ? 20 : -20) * s, sy = gy - 108 * s;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * 48 * s * (i ? 1 : -1), sy + Math.sin(a) * 48 * s); g.stroke();
  }
  // incisions: eye, belt and shoulder line scratched back to clay
  incise(2);
  if (head !== "pig") { g.beginPath(); g.arc(x + 3 * s, hy - 2 * s, 2 * s, 0, Math.PI * 2); g.stroke(); }
  g.beginPath(); g.moveTo(x - 6 * s, gy - 72 * s); g.lineTo(x + 6 * s, gy - 72 * s); g.stroke();
  g.beginPath(); g.moveTo(x - 18 * s, gy - 106 * s); g.quadraticCurveTo(x, gy - 96 * s, x + 18 * s, gy - 106 * s); g.stroke();
}

function ship(x, y, w, { sail = true } = {}) {
  black();
  g.beginPath();
  g.moveTo(x - w / 2, y - 40);
  g.quadraticCurveTo(x - w / 2 + 20, y + 12, x, y + 12);
  g.quadraticCurveTo(x + w / 2 - 20, y + 12, x + w / 2, y - 34);
  g.lineTo(x + w / 2 - 14, y - 10);
  g.lineTo(x - w / 2 + 14, y - 10);
  g.closePath(); g.fill();
  g.lineWidth = 6; g.lineCap = "round";
  g.beginPath(); g.arc(x - w / 2 + 2, y - 48, 9, 0.3, Math.PI * 1.6); g.stroke(); // stern curl
  g.beginPath(); g.moveTo(x + w / 2, y - 34); g.lineTo(x + w / 2 + 18, y - 20); g.stroke(); // ram
  g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { const ox = x - w * 0.34 + i * (w * 0.68 / 8); g.beginPath(); g.moveTo(ox, y); g.lineTo(ox - 16, y + 44); g.stroke(); }
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x, y - 190); g.stroke();
  if (sail) {
    g.fillRect(x - 70, y - 182, 140, 90);
    incise(2);
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x - 70 + i * 23, y - 180); g.lineTo(x - 70 + i * 23, y - 94); g.stroke(); }
    for (let j = 1; j < 3; j++) { g.beginPath(); g.moveTo(x - 68, y - 182 + j * 30); g.lineTo(x + 68, y - 182 + j * 30); g.stroke(); }
  }
  incise(2);
  g.beginPath(); g.moveTo(x - w / 2 + 30, y - 4); g.lineTo(x + w / 2 - 30, y - 4); g.stroke();
  for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(x - w * 0.3 + i * w * 0.1, y - 4, 4, 0, Math.PI * 2); g.stroke(); }
}

function sheep(x, gy, s = 1) {
  black();
  g.beginPath(); g.ellipse(x, gy - 34 * s, 34 * s, 20 * s, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x + 36 * s, gy - 46 * s, 12 * s, 8 * s, -0.4, 0, Math.PI * 2); g.fill();
  g.lineWidth = 5 * s;
  for (const lx of [-22, -10, 14, 24]) { g.beginPath(); g.moveTo(x + lx * s, gy - 24 * s); g.lineTo(x + lx * s, gy); g.stroke(); }
  incise(2);
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x - 20 * s + i * 8 * s, gy - 38 * s + (i % 2) * 6 * s, 5 * s, 0, Math.PI); g.stroke(); }
}
function pig(x, gy, s = 1) {
  black();
  g.beginPath(); g.ellipse(x, gy - 28 * s, 36 * s, 18 * s, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(x + 30 * s, gy - 38 * s); g.lineTo(x + 54 * s, gy - 30 * s); g.lineTo(x + 32 * s, gy - 18 * s); g.fill();
  g.beginPath(); g.moveTo(x + 22 * s, gy - 42 * s); g.lineTo(x + 26 * s, gy - 56 * s); g.lineTo(x + 32 * s, gy - 40 * s); g.fill();
  g.lineWidth = 6 * s;
  for (const lx of [-22, -12, 14, 24]) { g.beginPath(); g.moveTo(x + lx * s, gy - 16 * s); g.lineTo(x + lx * s, gy); g.stroke(); }
  g.lineWidth = 3 * s; g.beginPath(); g.arc(x - 40 * s, gy - 32 * s, 6 * s, 0, Math.PI * 1.5); g.stroke();
  incise(2); g.beginPath(); g.arc(x + 34 * s, gy - 32 * s, 2 * s, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(x - 12 * s, gy - 40 * s); g.quadraticCurveTo(x + 4 * s, gy - 30 * s, x - 4 * s, gy - 16 * s); g.stroke();
}
function siren(x, y, s = 1) {
  black();
  g.beginPath(); g.ellipse(x, y, 30 * s, 18 * s, -0.15, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(x - 24 * s, y - 4 * s); g.lineTo(x - 62 * s, y + 10 * s); g.lineTo(x - 26 * s, y + 12 * s); g.fill(); // tail
  g.beginPath(); g.moveTo(x - 6 * s, y - 10 * s); g.quadraticCurveTo(x - 30 * s, y - 60 * s, x + 10 * s, y - 34 * s); g.fill(); // raised wing
  g.beginPath(); g.arc(x + 32 * s, y - 22 * s, 11 * s, 0, Math.PI * 2); g.fill(); // a woman's head
  g.beginPath(); g.moveTo(x + 22 * s, y - 28 * s); g.quadraticCurveTo(x + 14 * s, y - 6 * s, x + 26 * s, y + 4 * s); g.lineTo(x + 30 * s, y - 16 * s); g.fill(); // hair
  g.lineWidth = 4 * s; g.beginPath(); g.moveTo(x + 4 * s, y + 16 * s); g.lineTo(x + 6 * s, y + 34 * s); g.stroke(); g.beginPath(); g.moveTo(x + 14 * s, y + 14 * s); g.lineTo(x + 16 * s, y + 34 * s); g.stroke();
  incise(2);
  for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x - 8 * s + i * 8 * s, y + 2 * s, 6 * s, 0, Math.PI); g.stroke(); }
  g.beginPath(); g.arc(x + 35 * s, y - 24 * s, 2 * s, 0, Math.PI * 2); g.stroke();
}

/* ---------- Six panels ---------- */

const PANEL = TW / 6;
const PANELS = [
  function polyphemus(top, gy) {
    // The giant sits against the cave wall, one eye incised large.
    black();
    const x = 150;
    g.beginPath(); g.arc(x, gy - 250, 28, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(x - 50, gy - 220); g.lineTo(x + 54, gy - 220); g.lineTo(x + 20, gy - 120); g.lineTo(x - 30, gy - 120); g.fill();
    g.lineWidth = 22; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - 10, gy - 124); g.lineTo(x + 70, gy - 110); g.lineTo(x + 76, gy); g.stroke();
    g.beginPath(); g.moveTo(x - 20, gy - 124); g.lineTo(x + 40, gy - 96); g.lineTo(x + 30, gy); g.stroke();
    g.lineWidth = 14; g.beginPath(); g.moveTo(x + 40, gy - 210); g.lineTo(x + 110, gy - 196); g.stroke();
    g.beginPath(); g.moveTo(x + 112, gy - 214); g.lineTo(x + 136, gy - 214); g.lineTo(x + 128, gy - 190); g.lineTo(x + 118, gy - 190); g.fill(); // the cup
    incise(3); g.beginPath(); g.arc(x + 8, gy - 256, 9, 0, Math.PI * 2); g.stroke();
    incise(2); g.beginPath(); g.moveTo(x - 20, gy - 230); g.quadraticCurveTo(x + 10, gy - 200, x + 34, gy - 228); g.stroke();
    person(300, gy, 1, { arms: [-0.9, -0.5], stride: 22 });
    sheep(420, gy, 0.85);
  },
  function aeolus(top, gy) {
    ship(250, gy - 50, 360);
    black();
    // the bag of winds, opened, and the winds spilling out of it
    g.beginPath(); g.arc(80, top + 80, 40, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(104, top + 50); g.lineTo(130, top + 34); g.lineTo(118, top + 64); g.fill();
    g.lineWidth = 6; g.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const y = top + 50 + i * 26;
      g.beginPath(); g.moveTo(130, y); g.bezierCurveTo(200, y - 20, 260, y + 30, 330 + i * 30, y - 6);
      g.arc(330 + i * 30, y + 6, 12, -Math.PI / 2, Math.PI, false); g.stroke();
    }
    incise(2); g.beginPath(); g.arc(80, top + 80, 26, 0.3, 2.6); g.stroke();
    person(230, gy - 84, 0.55, { arms: [-1.1, -1.3] });
    person(300, gy - 84, 0.55, { arms: [-1.3, -1.0] });
  },
  function circe(top, gy) {
    person(110, gy, 1.05, { dress: true, arms: [-0.2, -0.9] });
    black(); g.lineWidth = 5; g.beginPath(); g.moveTo(160, gy - 150); g.lineTo(178, gy - 190); g.stroke(); // her wand
    person(260, gy, 0.95, { head: "pig", arms: [0.6, -0.3], stride: 14 });
    pig(360, gy, 0.9);
    pig(450, gy - 6, 0.75);
  },
  function sirens(top, gy) {
    ship(210, gy - 50, 330, { sail: false });
    // tied to the mast
    person(210, gy - 64, 0.62, { arms: [-1.45, -1.45], stride: 6 });
    incise(3); for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(196, gy - 120 - k * 12); g.lineTo(224, gy - 120 - k * 12); g.stroke(); }
    black(); g.beginPath(); g.moveTo(400, gy); g.quadraticCurveTo(430, gy - 120, 470, gy - 110); g.quadraticCurveTo(512, gy - 80, 512, gy); g.fill(); // the rock
    siren(430, gy - 150, 0.9);
    siren(470, top + 70, 0.7);
  },
  function scylla(top, gy) {
    ship(170, gy - 50, 300);
    black();
    // the whirlpool: a black disc with a spiral scratched into it
    g.beginPath(); g.ellipse(120, gy - 4, 90, 18, 0, 0, Math.PI * 2); g.fill();
    incise(2); g.beginPath();
    for (let a = 0; a < Math.PI * 8; a += 0.1) { const r = 4 + a * 3; g.lineTo(120 + Math.cos(a) * r, gy - 4 + Math.sin(a) * r * 0.2); }
    g.stroke();
    black(); g.beginPath(); g.moveTo(512, gy); g.lineTo(512, top + 60); g.quadraticCurveTo(470, top + 120, 440, gy); g.fill(); // her rock
    g.lineCap = "round";
    for (let k = 0; k < 6; k++) {
      const hx = 250 + k * 30 - (k % 2) * 16, hy = top + 40 + (k % 3) * 46;
      g.lineWidth = 9; black();
      g.beginPath(); g.moveTo(470, top + 140 + k * 8); g.bezierCurveTo(420, top + 60 + k * 20, hx + 70, hy + 60, hx, hy); g.stroke();
      g.beginPath(); g.ellipse(hx - 6, hy, 16, 10, -0.3, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(hx - 18, hy - 2); g.lineTo(hx - 34, hy + 6); g.lineTo(hx - 16, hy + 8); g.fill();
      g.beginPath(); g.moveTo(hx + 2, hy - 8); g.lineTo(hx + 4, hy - 20); g.lineTo(hx + 10, hy - 6); g.fill();
      incise(2); g.beginPath(); g.arc(hx - 10, hy - 2, 2, 0, Math.PI * 2); g.stroke();
    }
  },
  function ithaca(top, gy) {
    person(70, gy, 0.95, { kneel: true, arms: [-0.05, 0.02] });
    black(); g.lineWidth = 6; g.beginPath(); g.arc(30, gy - 104, 52, -1.25, 1.25); g.stroke(); // the bow
    g.lineWidth = 2; g.beginPath(); g.moveTo(30 + Math.cos(-1.25) * 52, gy - 104 + Math.sin(-1.25) * 52); g.lineTo(20, gy - 104); g.lineTo(30 + Math.cos(1.25) * 52, gy - 104 + Math.sin(1.25) * 52); g.stroke();
    for (let i = 0; i < 12; i++) {
      const x = 140 + i * 31;
      black(); g.fillRect(x - 3, gy - 104, 6, 104);
      g.beginPath(); g.moveTo(x, gy - 132); g.quadraticCurveTo(x + 18, gy - 120, x, gy - 98); g.quadraticCurveTo(x - 18, gy - 120, x, gy - 132); g.fill();
      incise(2); g.beginPath(); g.arc(x, gy - 115, 4, 0, Math.PI * 2); g.stroke();
    }
    black(); g.lineWidth = 3; g.beginPath(); g.moveTo(20, gy - 104); g.lineTo(150 + 11 * 31 + 60, gy - 116); g.stroke(); // the arrow through every ring
    g.beginPath(); g.moveTo(150 + 11 * 31 + 60, gy - 116); g.lineTo(150 + 11 * 31 + 46, gy - 124); g.lineTo(150 + 11 * 31 + 48, gy - 108); g.fill();
  },
];

function paint() {
  clayGround();
  band(0, 0.25); // foot
  line(0.27, 8);
  rays(0.29, 0.56);
  line(0.585, 8);
  line(0.605, 4);
  // frieze between 0.63 and 1.13
  const fTop = Y(1.13), fBot = Y(0.63), bh = fBot - fTop;
  PANELS.forEach((draw, i) => {
    g.save();
    g.translate(i * PANEL, fTop);
    const k = Math.min(1, bh / 420);
    g.translate(0, bh - 420 * k);
    g.scale(k, k);
    draw(10, 404);
    g.restore();
  });
  line(1.145, 4);
  meander(1.16, 1.25);
  line(1.27, 4);
  tongues(1.3, 1.46);
  band(1.5, 2.2); // neck and lip
  incise(3);
  for (const y of [1.58, 1.9]) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(TW, Y(y)); g.stroke(); }
}
paint();

/* ---------- Roughness: glaze is glossy, bare clay is matte ---------- */

const rough = document.createElement("canvas");
rough.width = TW / 2; rough.height = TH / 2;
{
  const r = rough.getContext("2d");
  r.drawImage(tex, 0, 0, rough.width, rough.height);
  const img = r.getImageData(0, 0, rough.width, rough.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] < 90 ? 70 : 205; // green channel carries roughness
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  r.putImageData(img, 0, 0);
}

/* ---------- Scene ---------- */

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);

{
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color("#163f5e"), side: THREE.BackSide })));
  const soft = (w, h, color, k, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.set(...rot); studio.add(m);
  };
  soft(1.2, 5, "#fff4e6", 5, [-4.5, 1.5, 3], [0, Math.PI / 3, 0]); // a tall window, front left
  soft(0.5, 4, "#cfe4ff", 3, [4.8, 1, -2], [0, -Math.PI / 2.4, 0]); // blue rim from behind right
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.04).texture;
  scene.environmentIntensity = 0.8;
}
scene.add(new THREE.HemisphereLight("#cfe1ee", "#3a2016", 0.7));
const key = new THREE.DirectionalLight("#fff0dc", 2.2);
key.position.set(-3, 4, 5);
scene.add(key);
const rim = new THREE.DirectionalLight("#9fc6ea", 1.6);
rim.position.set(4, 2, -3);
scene.add(rim);

const color = new THREE.CanvasTexture(tex);
color.colorSpace = THREE.SRGBColorSpace;
color.anisotropy = renderer.capabilities.getMaxAnisotropy();
color.wrapS = THREE.RepeatWrapping;
const roughTex = new THREE.CanvasTexture(rough);
roughTex.wrapS = THREE.RepeatWrapping;

const pot = new THREE.Group();
scene.add(pot);
const body = new THREE.Mesh(
  new THREE.LatheGeometry(profile, 160),
  new THREE.MeshStandardMaterial({ map: color, roughnessMap: roughTex, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
);
pot.add(body);
// Two handles from neck to shoulder, at the seams between the first and last episodes.
const glazeMat = new THREE.MeshStandardMaterial({ color: GLAZE, roughness: 0.3 });
for (const side of [1, -1]) {
  const c = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.86, side * 0.2), new THREE.Vector3(0, 1.9, side * 0.42),
    new THREE.Vector3(0, 1.74, side * 0.52), new THREE.Vector3(0, 1.5, side * 0.44), new THREE.Vector3(0, 1.4, side * 0.38),
  ]);
  pot.add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.035, 10), glazeMat));
}
// a soft contact shadow under the foot
{
  const s = document.createElement("canvas");
  s.width = s.height = 128;
  const sg = s.getContext("2d");
  const gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgb(4 18 30 / 0.55)"); gr.addColorStop(1, "rgb(4 18 30 / 0)");
  sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(s), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  scene.add(shadow);
  pot.userData.shadow = shadow;
}

/* ---------- Scroll → turn ---------- */

const INTRO = 0.07, SPAN = (0.985 - INTRO) / 6;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const panelAngle = (k) => -((k + 0.5) / 6) * Math.PI * 2; // brings panel k round to face the camera
let angle = panelAngle(0) + 0.9, shown = -2;

function targetAngle(p) {
  if (p < INTRO) return panelAngle(0) + 0.9 * (1 - smooth(0, INTRO, p));
  const x = (p - INTRO) / SPAN, i = Math.min(5, Math.floor(x)), f = x - i;
  // Each episode rests at the front for the first half of its stretch, then the pot turns on.
  const next = i < 5 ? smooth(0.55, 1, f) : 0;
  return panelAngle(i) + (panelAngle(i + 1) - panelAngle(i)) * next;
}
function progress() {
  const max = track.offsetHeight - innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
}
function captions(p) {
  const i = p < INTRO * 0.6 ? -1 : Math.min(5, Math.floor(Math.max(0, (p - INTRO) / SPAN + 0.2)));
  if (i === shown) return;
  shown = i;
  title.classList.toggle("gone", i >= 0);
  items.forEach((li, k) => li.classList.toggle("on", k === i));
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const narrow = camera.aspect < 0.9;
  const d = narrow ? 7.6 / Math.max(0.55, camera.aspect) * 0.62 : 5.3;
  camera.position.set(0, narrow ? 1.25 : 1.15, d);
  camera.lookAt(0, narrow ? 0.85 : 1.05, 0);
  pot.position.x = narrow ? 0 : -0.15 * camera.aspect;
  pot.userData.shadow.position.x = pot.position.x;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const p = progress();
  const goal = targetAngle(p);
  angle += (goal - angle) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 7));
  pot.rotation.y = angle;
  pot.rotation.z = reduceMotion ? 0 : Math.sin(now / 1900) * 0.012;
  captions(p);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
