// Punched Light: a kraft card with a headline punched through it as holes.
// A lamp in front of the card shines through every hole and throws the
// letters onto the wall behind. The scene is a tiny 3D setup drawn in 2D:
// each hole is pushed from the lamp, through the tilted card, onto the wall
// (z = 0), then everything goes through one perspective camera. The local
// Jacobian of that chain shapes every hole and every light spot, so tilting
// the card skews and stretches the projected letters.

const cv = document.getElementById("room");
const g = cv.getContext("2d");
const form = document.getElementById("punch");
const input = document.getElementById("words");

const BEAM = [255, 210, 63];
let W = 0, H = 0, dpr = 1;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
}

/* ---------- 3D setup (units) ---------- */
const CAM = 15, CARD_Z = 6.8, CARD_X = -2.6, CARD_Y = 1.5;
const LAMP = [-3.6, 2.6, 9.6];
const CW = 5, CH = 2.7;   // card size
let F = 1;                   // focal length in px, set on resize
function proj([x, y, z]) { const s = F / (CAM - z); return [W * 0.56 + x * s, H * 0.53 - y * s]; }

/* ---------- holes from Doto glyphs (connected components of the rendered dots) ---------- */
let holes = [], punchT = 0;
function makeHoles(text) {
  const words = text.trim().toUpperCase().split(/\s+/).filter(Boolean);
  // two lines at most, split near the middle
  let lines = [words.join(" ")];
  if (words.length > 1 && lines[0].length > 8) {
    let best = 1, bd = 1e9;
    for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(" ").length, b = words.slice(i).join(" ").length; if (Math.abs(a - b) < bd) { bd = Math.abs(a - b); best = i; } }
    lines = [words.slice(0, best).join(" "), words.slice(best).join(" ")];
  }
  const c = document.createElement("canvas");
  const PW = 1400, PH = 700;
  c.width = PW; c.height = PH;
  const x = c.getContext("2d", { willReadFrequently: true });
  const longest = Math.max(...lines.map((l) => l.length));
  let size = Math.min(300, (PW * 0.9) / (longest * 0.62), (PH * 0.85) / (lines.length * 1.05));
  x.font = `900 ${size}px "Doto"`;
  const wMax = Math.max(...lines.map((l) => x.measureText(l).width));
  if (wMax > PW * 0.9) { size *= (PW * 0.9) / wMax; x.font = `900 ${size}px "Doto"`; }
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach((l, i) => x.fillText(l, PW / 2, PH / 2 + (i - (lines.length - 1) / 2) * size * 1.02));
  const data = x.getImageData(0, 0, PW, PH).data;
  const seen = new Uint8Array(PW * PH), out = [];
  for (let p = 0; p < PW * PH; p++) {
    if (seen[p] || data[p * 4 + 3] < 110) continue;
    // flood fill one dot
    let sx = 0, sy = 0, n = 0;
    const stack = [p]; seen[p] = 1;
    while (stack.length) {
      const q = stack.pop(), qx = q % PW, qy = (q / PW) | 0;
      sx += qx; sy += qy; n++;
      for (const nb of [q - 1, q + 1, q - PW, q + PW]) {
        if (nb < 0 || nb >= PW * PH || seen[nb] || data[nb * 4 + 3] < 110) continue;
        seen[nb] = 1; stack.push(nb);
      }
    }
    if (n > 6) out.push({ u: sx / n, v: sy / n, r: Math.sqrt(n / Math.PI) });
  }
  // map canvas px to card units
  const k = (CW * 0.86) / PW;
  holes = out.map((h) => ({ u: (h.u - PW / 2) * k, v: -(h.v - PH / 2) * k, r: Math.min(h.r * k, 0.09) }));
  holes.sort((a, b) => a.u - b.u + (b.v - a.v) * 0.01);
  holes.forEach((h, i) => (h.at = (i / holes.length) * 0.9 + Math.random() * 0.06));
  punchT = 0;
}

/* ---------- glow sprite ---------- */
const spot = document.createElement("canvas");
spot.width = spot.height = 64;
{
  const s = spot.getContext("2d"), gr = s.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255, 246, 200, 1)"); gr.addColorStop(0.35, "rgba(255, 210, 63, 0.85)"); gr.addColorStop(0.7, "rgba(255, 190, 40, 0.18)"); gr.addColorStop(1, "rgba(255, 190, 40, 0)");
  s.fillStyle = gr; s.fillRect(0, 0, 64, 64);
}

/* ---------- tilt ---------- */
let tx = 0, ty = 0, ax = 0, ay = 0, pointer = false;
addEventListener("pointermove", (e) => { pointer = true; tx = (e.clientX / W - 0.5) * 2; ty = (e.clientY / H - 0.5) * 2; });
addEventListener("keydown", (e) => {
  if (e.target === input) return;
  if (e.key === "ArrowLeft") tx = Math.max(-1, tx - 0.15);
  if (e.key === "ArrowRight") tx = Math.min(1, tx + 0.15);
  if (e.key === "ArrowUp") ty = Math.max(-1, ty - 0.15);
  if (e.key === "ArrowDown") ty = Math.min(1, ty + 0.15);
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const v = input.value.trim();
  if (v) { makeHoles(v); input.value = ""; }
});

/* ---------- frame ---------- */
function frame(now) {
  const t = now / 1000;
  if (!pointer) { tx = Math.sin(t * 0.35) * 0.5; ty = Math.sin(t * 0.27) * 0.3; }
  ax += (tx - ax) * 0.08; ay += (ty - ay) * 0.08;
  const rotY = ax * 0.62, rotX = ay * 0.42;
  const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
  const toWorld = (u, v) => {
    // rotate about y then x, then move to the card's depth
    const x1 = u * cy, z1 = -u * sy;
    const y2 = v * cx - z1 * sx, z2 = v * sx + z1 * cx;
    return [x1 + CARD_X, y2 + CARD_Y, z2 + CARD_Z];
  };
  const toWall = (P) => { const k = LAMP[2] / (LAMP[2] - P[2]); return [LAMP[0] + (P[0] - LAMP[0]) * k, LAMP[1] + (P[1] - LAMP[1]) * k, 0]; };
  const normal = [sy * cx, -sx, cy * cx];

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // the wall, with the lamp's soft pool
  g.fillStyle = "#141210"; g.fillRect(0, 0, W, H);
  const lw = proj([LAMP[0] * 0.6, LAMP[1] * 0.4, 0]);
  const pool = g.createRadialGradient(lw[0], lw[1], 0, lw[0], lw[1], Math.max(W, H) * 0.75);
  pool.addColorStop(0, "rgba(255, 210, 63, 0.16)"); pool.addColorStop(0.5, "rgba(255, 190, 60, 0.06)"); pool.addColorStop(1, "rgba(255, 190, 60, 0)");
  g.fillStyle = pool; g.fillRect(0, 0, W, H);
  // the card's shadow on the wall
  const corners = [[-CW / 2, CH / 2], [CW / 2, CH / 2], [CW / 2, -CH / 2], [-CW / 2, -CH / 2]];
  g.fillStyle = "rgba(6, 5, 4, 0.78)";
  g.beginPath();
  corners.forEach(([u, v], i) => { const p = proj(toWall(toWorld(u, v))); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); });
  g.closePath(); g.fill();

  // light through each hole, landing on the wall
  const pt = Math.min(1, punchT);
  const e = 0.02;
  g.globalCompositeOperation = "lighter";
  for (const h of holes) {
    if (h.at > pt) continue;
    const pop = Math.min(1, (pt - h.at) * 14);
    const c = proj(toWall(toWorld(h.u, h.v)));
    const pu = proj(toWall(toWorld(h.u + e, h.v))), pv = proj(toWall(toWorld(h.u, h.v + e)));
    const a = (pu[0] - c[0]) / e, b = (pu[1] - c[1]) / e, cc = (pv[0] - c[0]) / e, d = (pv[1] - c[1]) / e;
    const R = h.r * 2.0 * (0.6 + 0.4 * pop);
    g.setTransform(dpr * a * R / 32, dpr * b * R / 32, dpr * cc * R / 32, dpr * d * R / 32, dpr * (c[0] - (a + cc) * R), dpr * (c[1] - (b + d) * R));
    g.globalAlpha = 0.9 * pop;
    g.drawImage(spot, 0, 0);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  // the card: kraft, lit by the lamp
  const centre = toWorld(0, 0);
  const L = [LAMP[0] - centre[0], LAMP[1] - centre[1], LAMP[2] - centre[2]], ll = Math.hypot(...L);
  const lit = Math.max(0.25, (L[0] * normal[0] + L[1] * normal[1] + L[2] * normal[2]) / ll);
  const pc = corners.map(([u, v]) => proj(toWorld(u, v)));
  const kg = g.createLinearGradient(pc[0][0], pc[0][1], pc[2][0], pc[2][1]);
  const k1 = 0.62 + lit * 0.45, k2 = 0.5 + lit * 0.4;
  kg.addColorStop(0, `rgb(${196 * k1 | 0}, ${154 * k1 | 0}, ${108 * k1 | 0})`);
  kg.addColorStop(1, `rgb(${196 * k2 | 0}, ${154 * k2 | 0}, ${108 * k2 | 0})`);
  g.fillStyle = kg;
  g.beginPath(); pc.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
  // fibres
  g.save(); g.clip();
  g.strokeStyle = "rgba(90, 60, 30, 0.07)"; g.lineWidth = 1;
  for (let i = 0; i < 70; i++) {
    const u = ((i * 0.6180339) % 1 - 0.5) * CW, v = ((i * 0.3819) % 1 - 0.5) * CH;
    const p0 = proj(toWorld(u, v)), p1 = proj(toWorld(u + 0.25, v + 0.03));
    g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
  }
  g.restore();
  // a crisp lighter edge on top
  g.strokeStyle = "rgba(255, 236, 200, 0.35)"; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(pc[0][0], pc[0][1]); g.lineTo(pc[1][0], pc[1][1]); g.stroke();

  // the holes: you see the dark wall through them, with a lit rim
  for (const h of holes) {
    if (h.at > pt) continue;
    const pop = Math.min(1, (pt - h.at) * 14);
    const c = proj(toWorld(h.u, h.v));
    const pu = proj(toWorld(h.u + e, h.v)), pv = proj(toWorld(h.u, h.v + e));
    const a = (pu[0] - c[0]) / e, b = (pu[1] - c[1]) / e, cc = (pv[0] - c[0]) / e, d = (pv[1] - c[1]) / e;
    const R = h.r * 0.82 * pop;
    g.setTransform(dpr * a * R, dpr * b * R, dpr * cc * R, dpr * d * R, dpr * c[0], dpr * c[1]);
    g.fillStyle = "#0d0b09";
    g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill();
    g.fillStyle = "rgba(255, 210, 63, 0.28)";
    g.beginPath(); g.arc(0.3, -0.3, 0.38, 0, 7); g.fill();
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  punchT += 1 / 60 / 1.1;
  requestAnimationFrame(frame);
}

function fit() { resize(); F = Math.min(W / 11, H / 9.5) * CAM * 0.5; }
addEventListener("resize", fit);
document.fonts.load('900 100px "Doto"').then(() => document.fonts.ready).then(() => {
  fit();
  makeHoles("Punched Light");
  requestAnimationFrame(frame);
});
