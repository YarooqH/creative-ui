// Descent: one long scroll from the surface to the bottom of the trench.
// A fixed canvas paints the water for the depth on screen. Below the
// sunlight zone a darkness layer covers everything except a torch hole at
// the cursor. Creatures live at fixed depths: their bodies sit under the
// darkness, so the torch is the only way to see them, but their own
// photophores glow through on top. Lighting one up counts it as found.

const cv = document.getElementById("sea");
const g = cv.getContext("2d");
const dark = document.createElement("canvas");
const dg = dark.getContext("2d");
const $ = (id) => document.getElementById(id);

const BOTTOM = 10900, SPAN = 11000, SURF = 0.55;
const GLOW = "95, 246, 255";
let W = 0, H = 0, dpr = 1, pxm = 1, maxScroll = 1;

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  for (const c of [cv, dark]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  maxScroll = Math.max(1, document.documentElement.scrollHeight - H);
  pxm = (maxScroll + H * (SURF - 0.5)) / SPAN;
}
const depthAt = (sy, y) => (sy + y - SURF * H) / pxm;     // metres at screen y
const screenY = (sy, d) => SURF * H + d * pxm - sy;

/* ---------- water colour by depth ---------- */
const STOPS = [[0, [47, 196, 192]], [150, [19, 138, 156]], [600, [11, 77, 107]], [1500, [6, 34, 56]], [4000, [2, 10, 20]], [11000, [0, 2, 5]]];
function water(d) {
  if (d <= 0) return STOPS[0][1];
  for (let i = 1; i < STOPS.length; i++) {
    if (d <= STOPS[i][0]) {
      const [d0, a] = STOPS[i - 1], [d1, b] = STOPS[i], k = (d - d0) / (d1 - d0);
      return a.map((v, j) => Math.round(v + (b[j] - v) * k));
    }
  }
  return STOPS[STOPS.length - 1][1];
}
const rgb = (c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- creatures ---------- */
// x is a fraction of the width; s is scale; spots are glowing photophores in local units
const C = [
  { kind: "hatchet", name: "Hatchetfish", d: 480, x: 0.72, s: 1 },
  { kind: "lantern", name: "Lanternfish", d: 760, x: 0.3, s: 1 },
  { kind: "lantern", name: "Lanternfish", d: 820, x: 0.4, s: 0.8, flip: true },
  { kind: "comb", name: "Comb jelly", d: 1350, x: 0.64, s: 1.1 },
  { kind: "crown", name: "Crown jelly", d: 2050, x: 0.36, s: 1.2 },
  { kind: "chain", name: "Siphonophore", d: 2900, x: 0.58, s: 1 },
  { kind: "squid", name: "Firefly squid", d: 3800, x: 0.3, s: 1.1 },
  { kind: "angler", name: "Anglerfish", d: 4900, x: 0.66, s: 1.25 },
  { kind: "crown", name: "Crown jelly", d: 6400, x: 0.28, s: 0.8 },
  { kind: "snail", name: "Snailfish", d: 8600, x: 0.6, s: 1.2 },
].map((c, i) => ({ ...c, s: c.s * 1.5, i, found: false, lit: 0, seen: 0 }));
$("found").textContent = `Found 0 of ${C.length}`;

// each drawer paints the body (seen by torch) and returns glow spots [x, y, r]
function body(ctx, c, t) {
  const spots = [];
  ctx.lineWidth = 2;
  const flesh = "#6b3a3f", pale = "#c7b9c4", dim = "#2c3640";
  switch (c.kind) {
    case "lantern": {
      ctx.fillStyle = "#3f4b57";
      ctx.beginPath(); ctx.ellipse(0, 0, 34, 11, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-48, -12 + Math.sin(t * 8) * 3); ctx.lineTo(-48, 12 + Math.sin(t * 8) * 3); ctx.fill();
      ctx.fillStyle = "#dfe8ee"; ctx.beginPath(); ctx.arc(22, -3, 5, 0, 7); ctx.fill();
      ctx.fillStyle = "#0b1015"; ctx.beginPath(); ctx.arc(23, -3, 3, 0, 7); ctx.fill();
      for (let k = 0; k < 7; k++) spots.push([-20 + k * 7, 7, 1.8]);
      spots.push([28, 2, 2.4]);
      break;
    }
    case "hatchet": {
      ctx.fillStyle = "#8d9aa6";
      ctx.beginPath(); ctx.moveTo(26, -4); ctx.quadraticCurveTo(10, -24, -18, -14); ctx.lineTo(-30, -6); ctx.lineTo(-44, -14); ctx.lineTo(-40, 0); ctx.lineTo(-44, 14); ctx.lineTo(-30, 6); ctx.quadraticCurveTo(-10, 30, 18, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e9f1f6"; ctx.beginPath(); ctx.arc(16, -8, 6, 0, 7); ctx.fill();
      ctx.fillStyle = "#0b1015"; ctx.beginPath(); ctx.arc(17, -9, 3.5, 0, 7); ctx.fill();
      for (let k = 0; k < 8; k++) spots.push([-16 + k * 4.6, 13 + Math.sin(k * 0.5) * 3, 1.6]);
      break;
    }
    case "comb": {
      ctx.strokeStyle = "rgba(210, 230, 240, 0.5)"; ctx.fillStyle = "rgba(170, 200, 215, 0.16)";
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 34, 0, 0, 7); ctx.fill(); ctx.stroke();
      for (let r = 0; r < 6; r++) {
        const xx = -16 + r * 6.4, sc = Math.sqrt(Math.max(0, 1 - (xx / 22) ** 2));
        for (let k = 0; k < 7; k++) {
          const yy = (-28 + k * 9.3) * sc, w = (Math.sin(t * 6 - k * 0.9 + r) + 1) / 2;
          spots.push([xx, yy, 0.8 + w * 1.8, 0.4 + w * 0.6]);
        }
      }
      break;
    }
    case "crown": {
      const pulse = Math.sin(t * 2.2);
      ctx.fillStyle = "#7a2e3a";
      ctx.beginPath(); ctx.ellipse(0, 0, 34 + pulse * 3, 20 - pulse * 2, 0, Math.PI, 0); ctx.lineTo(34, 4); ctx.quadraticCurveTo(0, 10, -34, 4); ctx.fill();
      ctx.strokeStyle = "rgba(180, 110, 120, 0.7)"; ctx.lineWidth = 1.3;
      for (let k = 0; k < 9; k++) {
        const x0 = -28 + k * 7;
        ctx.beginPath(); ctx.moveTo(x0, 6);
        for (let s = 1; s <= 8; s++) ctx.lineTo(x0 + Math.sin(t * 1.4 + k + s * 0.6) * s * 1.2, 6 + s * 9);
        ctx.stroke();
      }
      for (let k = 0; k < 14; k++) {
        const a = Math.PI + (k / 13) * Math.PI, w = (Math.sin(t * 5 - k * 0.7) + 1) / 2;
        spots.push([Math.cos(a) * (30 + pulse * 3), Math.sin(a) * (16 - pulse * 2) + 2, 1 + w * 2.6, 0.3 + w * 0.7]);
      }
      break;
    }
    case "chain": {
      ctx.strokeStyle = "rgba(200, 220, 230, 0.4)"; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) { const x = -160 + k * 8, y = Math.sin(k * 0.25 + t * 0.8) * 16; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      for (let k = 0; k <= 40; k += 2) {
        const x = -160 + k * 8, y = Math.sin(k * 0.25 + t * 0.8) * 16;
        ctx.fillStyle = "rgba(190, 215, 230, 0.35)"; ctx.beginPath(); ctx.ellipse(x, y + 6, 4, 6, 0, 0, 7); ctx.fill();
        const w = (Math.sin(t * 3 - k * 0.35) + 1) / 2;
        spots.push([x, y + 6, 1 + w * 2.2, 0.25 + w * 0.75]);
      }
      break;
    }
    case "squid": {
      ctx.fillStyle = flesh;
      ctx.beginPath(); ctx.moveTo(40, 0); ctx.quadraticCurveTo(20, -14, -6, -10); ctx.lineTo(-6, 10); ctx.quadraticCurveTo(20, 14, 40, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(44, -4); ctx.lineTo(54, -12); ctx.lineTo(50, 0); ctx.lineTo(54, 12); ctx.lineTo(44, 4); ctx.fill();
      ctx.strokeStyle = flesh; ctx.lineWidth = 2.4;
      for (let k = 0; k < 6; k++) {
        ctx.beginPath(); ctx.moveTo(-6, -6 + k * 2.4);
        const ex = -46 - (k % 2) * 6, ey = -14 + k * 6 + Math.sin(t * 3 + k) * 4;
        ctx.quadraticCurveTo(-26, -6 + k * 2.4 + Math.sin(t * 3 + k) * 3, ex, ey); ctx.stroke();
        spots.push([ex, ey, 2.4]);
      }
      ctx.fillStyle = "#e9f1f6"; ctx.beginPath(); ctx.arc(-2, -2, 4.4, 0, 7); ctx.fill();
      for (let k = 0; k < 10; k++) spots.push([4 + k * 3.4, (k % 3 - 1) * 4, 1.1, 0.6]);
      break;
    }
    case "angler": {
      ctx.fillStyle = "#2f2a2e";
      ctx.beginPath(); ctx.ellipse(0, 0, 40, 32, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(-62, -18 + Math.sin(t * 3) * 3); ctx.lineTo(-62, 18 + Math.sin(t * 3) * 3); ctx.fill();
      ctx.fillStyle = "#120d10";
      ctx.beginPath(); ctx.moveTo(40, -6); ctx.quadraticCurveTo(10, 4, 38, 22); ctx.lineTo(44, 10); ctx.fill();
      ctx.strokeStyle = "#e8e0d4"; ctx.lineWidth = 1.6;
      for (let k = 0; k < 6; k++) { const x = 18 + k * 4; ctx.beginPath(); ctx.moveTo(x, -2 + k * 2); ctx.lineTo(x + 2, 6 + k * 2); ctx.stroke(); }
      ctx.fillStyle = "#e9f1f6"; ctx.beginPath(); ctx.arc(18, -14, 4, 0, 7); ctx.fill();
      ctx.strokeStyle = "#4b4247"; ctx.lineWidth = 2;
      const lx = 58 + Math.sin(t * 1.3) * 5, ly = -50 + Math.cos(t * 1.1) * 4;
      ctx.beginPath(); ctx.moveTo(6, -30); ctx.quadraticCurveTo(30, -66, lx, ly); ctx.stroke();
      spots.push([lx, ly + 4, 6 + Math.sin(t * 4) * 1.5, 1]);
      break;
    }
    case "snail": {
      ctx.fillStyle = pale; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(34, 0); ctx.bezierCurveTo(34, -22, -10, -18, -40, -4); ctx.quadraticCurveTo(-64, 2 + Math.sin(t * 2) * 6, -84, 2); ctx.quadraticCurveTo(-60, 10, -40, 8); ctx.bezierCurveTo(-10, 20, 34, 22, 34, 0); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = "#1c1c22"; ctx.beginPath(); ctx.arc(22, -6, 2.6, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(120, 90, 110, 0.5)"; ctx.beginPath(); ctx.moveTo(4, -10); ctx.quadraticCurveTo(-4, 0, 4, 12); ctx.stroke();
      spots.push([0, 0, 2, 0.25]);
      break;
    }
  }
  void dim;
  return spots;
}

/* ---------- marine snow ---------- */
const snow = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.6, v: 0.3 + Math.random() * 0.7 }));

/* ---------- pointer ---------- */
let mx = -1, my = -1, hasPointer = false;
addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; hasPointer = true; });
addEventListener("pointerdown", (e) => { mx = e.clientX; my = e.clientY; hasPointer = true; });
let tx = 0, ty = 0;

/* ---------- frame ---------- */
let foundCount = 0, lastZone = "";
function frame(now) {
  const t = now / 1000;
  const sy = scrollY;
  const mid = Math.max(0, depthAt(sy, H / 2));
  const surfY = screenY(sy, 0);

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // sky above the surface
  if (surfY > 0) {
    const sk = g.createLinearGradient(0, 0, 0, surfY);
    sk.addColorStop(0, "#e9fbf8"); sk.addColorStop(1, "#bfeee9");
    g.fillStyle = sk; g.fillRect(0, 0, W, surfY + 2);
  }
  // water: a gradient from the colour at the top of the water to the bottom of the screen
  const top = Math.max(0, surfY);
  if (top < H) {
    const wg = g.createLinearGradient(0, top, 0, H);
    for (let k = 0; k <= 6; k++) { const y = top + ((H - top) * k) / 6; wg.addColorStop(k / 6, rgb(water(Math.max(0, depthAt(sy, y))))); }
    g.fillStyle = wg; g.fillRect(0, top, W, H - top);
  }
  // surface waves and light rays
  if (surfY > -40 && surfY < H + 20) {
    g.fillStyle = "rgba(233, 251, 248, 0.9)";
    g.beginPath(); g.moveTo(0, surfY - 30);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, surfY + Math.sin(x * 0.012 + t * 1.6) * 6 + Math.sin(x * 0.031 - t * 2.3) * 3);
    g.lineTo(W, surfY - 30); g.closePath();
    g.fillStyle = "#bfeee9"; g.fill();
    g.strokeStyle = "rgba(255, 255, 255, 0.85)"; g.lineWidth = 2.5;
    g.beginPath();
    for (let x = 0; x <= W; x += 16) { const y = surfY + Math.sin(x * 0.012 + t * 1.6) * 6 + Math.sin(x * 0.031 - t * 2.3) * 3; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  const rayA = 1 - smooth(0, 380, mid);
  if (rayA > 0.01) {
    g.save(); g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 9; k++) {
      const x0 = ((k + 0.5) / 9) * W + Math.sin(t * 0.4 + k * 1.7) * 40, wTop = 30 + (k % 3) * 22;
      const y0 = Math.max(surfY, -10), len = 380 * pxm + 200;
      const rg = g.createLinearGradient(0, y0, 0, y0 + len);
      rg.addColorStop(0, `rgba(220, 255, 250, ${0.13 * rayA})`); rg.addColorStop(1, "rgba(220, 255, 250, 0)");
      g.fillStyle = rg;
      g.beginPath(); g.moveTo(x0 - wTop / 2, y0); g.lineTo(x0 + wTop / 2, y0); g.lineTo(x0 + wTop * 1.8 + 120, y0 + len); g.lineTo(x0 - wTop * 0.6 + 120, y0 + len); g.closePath(); g.fill();
    }
    g.restore();
  }
  // a school of small silhouettes in the bright water
  {
    const y = screenY(sy, 110);
    if (y > -100 && y < H + 100) {
      g.fillStyle = "rgba(6, 50, 70, 0.55)";
      for (let k = 0; k < 26; k++) {
        const x = ((k * 0.137 + t * 0.03) % 1.2 - 0.1) * W, yy = y + Math.sin(k * 2.1 + t) * 40 + (k % 5) * 14;
        g.beginPath(); g.ellipse(x, yy, 9, 3, 0, 0, 7); g.fill();
        g.beginPath(); g.moveTo(x - 8, yy); g.lineTo(x - 14, yy - 4); g.lineTo(x - 14, yy + 4); g.fill();
      }
    }
  }
  // marine snow
  g.fillStyle = "rgba(225, 245, 245, 0.55)";
  for (const p of snow) {
    const y = ((p.y * H * 1.4 - sy * p.v * 0.6 - t * 8 * p.v) % (H * 1.4) + H * 1.4) % (H * 1.4) - H * 0.2;
    if (y < surfY + 10) continue;
    g.beginPath(); g.arc(p.x * W + Math.sin(t * 0.5 + p.y * 20) * 6, y, p.r, 0, 7); g.fill();
  }
  // the trench floor
  const fy = screenY(sy, BOTTOM);
  if (fy < H + 40) {
    g.fillStyle = "#0b0d10";
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 24) g.lineTo(x, fy + Math.sin(x * 0.01) * 18 + Math.sin(x * 0.043) * 7);
    g.lineTo(W, H); g.closePath(); g.fill();
    g.fillStyle = "rgba(120, 130, 140, 0.25)";
    for (let k = 0; k < 40; k++) { const x = (k * 97.3) % W; g.beginPath(); g.arc(x, fy + 24 + (k * 37) % 50, 2 + (k % 4), 0, 7); g.fill(); }
  }

  // torch position (follows the pointer, wanders when there is none)
  const px = hasPointer ? mx : W * 0.5 + Math.sin(t * 0.5) * W * 0.25;
  const py = hasPointer ? my : H * 0.5 + Math.sin(t * 0.7) * H * 0.12;
  tx += (px - tx) * 0.35; ty += (py - ty) * 0.35;
  const R = Math.min(220, Math.max(140, W * 0.12));

  // creature bodies
  const spotsAll = [];
  for (const c of C) {
    const y = screenY(sy, c.d);
    if (y < -260 || y > H + 260) continue;
    const x = c.x * W + Math.sin(t * 0.25 + c.i * 2) * 40;
    const yy = y + Math.sin(t * 0.4 + c.i) * 12;
    const dist = Math.hypot(x - tx, yy - ty);
    const inTorch = dist < R * 0.85;
    c.lit += ((inTorch ? 1 : 0) - c.lit) * 0.12;
    if (inTorch) c.seen += 1 / 60;
    if (!c.found && c.seen > 0.35) { c.found = true; foundCount++; c.foundAt = t; }
    g.save(); g.translate(x, yy); g.scale(c.s * (c.flip ? -1 : 1), c.s);
    const sp = body(g, c, t + c.i);
    g.restore();
    spotsAll.push({ c, x, y: yy, sp });
  }

  // darkness with a torch hole
  const darkness = smooth(120, 900, mid) * 0.985;
  if (darkness > 0.01) {
    dg.setTransform(dpr, 0, 0, dpr, 0, 0);
    dg.globalCompositeOperation = "source-over";
    dg.clearRect(0, 0, W, H);
    dg.fillStyle = `rgba(0, 3, 7, ${darkness})`; dg.fillRect(0, 0, W, H);
    dg.globalCompositeOperation = "destination-out";
    const hole = dg.createRadialGradient(tx, ty, 0, tx, ty, R);
    hole.addColorStop(0, "rgba(0,0,0,1)"); hole.addColorStop(0.55, "rgba(0,0,0,0.9)"); hole.addColorStop(1, "rgba(0,0,0,0)");
    dg.fillStyle = hole; dg.beginPath(); dg.arc(tx, ty, R, 0, 7); dg.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(dark, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // a warm wash in the beam
    g.save(); g.globalCompositeOperation = "lighter";
    const beam = g.createRadialGradient(tx, ty, 0, tx, ty, R);
    beam.addColorStop(0, `rgba(255, 236, 200, ${0.1 * darkness})`); beam.addColorStop(1, "rgba(255, 236, 200, 0)");
    g.fillStyle = beam; g.beginPath(); g.arc(tx, ty, R, 0, 7); g.fill();
    g.restore();
  }

  // bioluminescence on top of the dark
  g.save(); g.globalCompositeOperation = "lighter";
  for (const { c, x, y, sp } of spotsAll) {
    const base = 0.35 + 0.25 * Math.sin(t * 1.7 + c.i * 1.3), k = base + c.lit * 0.65;
    for (const [lx, ly, r, a = 1] of sp) {
      const X = x + lx * c.s * (c.flip ? -1 : 1), Y = y + ly * c.s, rr = r * c.s;
      const gl = g.createRadialGradient(X, Y, 0, X, Y, rr * 5);
      gl.addColorStop(0, `rgba(${GLOW}, ${0.9 * k * a})`); gl.addColorStop(0.25, `rgba(${GLOW}, ${0.35 * k * a})`); gl.addColorStop(1, `rgba(${GLOW}, 0)`);
      g.fillStyle = gl; g.beginPath(); g.arc(X, Y, rr * 5, 0, 7); g.fill();
      g.fillStyle = `rgba(225, 255, 255, ${Math.min(1, k * a)})`; g.beginPath(); g.arc(X, Y, rr * 0.6, 0, 7); g.fill();
    }
  }
  g.restore();
  // names beside found creatures while they are lit
  g.font = '700 15px "Nunito"'; g.textAlign = "left";
  for (const { c, x, y } of spotsAll) {
    const a = c.found ? Math.max(c.lit, Math.max(0, 1 - (t - c.foundAt) / 3)) : 0;
    if (a < 0.02) continue;
    g.fillStyle = `rgba(${GLOW}, ${a})`;
    const lx = x + 60 * c.s + (c.kind === "chain" ? 110 : 0);
    g.fillText(c.name, lx, y - 10);
    g.fillStyle = `rgba(200, 240, 245, ${a * 0.75})`; g.font = '400 13px "Nunito"';
    g.fillText(`${Math.round(c.d).toLocaleString("en-US")} m`, lx, y + 8);
    g.font = '700 15px "Nunito"';
  }
  // a small ring for the torch cursor
  if (darkness > 0.3) {
    g.strokeStyle = `rgba(${GLOW}, 0.7)`; g.lineWidth = 1.5;
    g.beginPath(); g.arc(tx, ty, 7, 0, 7); g.stroke();
  }

  // gauge
  $("depth").textContent = Math.round(Math.min(BOTTOM, mid)).toLocaleString("en-US");
  const zone = mid < 5 ? "Surface" : mid < 200 ? "Sunlight zone" : mid < 1000 ? "Twilight zone" : mid < 4000 ? "Midnight zone" : mid < 6000 ? "Abyss" : mid < BOTTOM - 20 ? "Trench" : "The bottom";
  if (zone !== lastZone) { $("zone").textContent = zone; lastZone = zone; }
  const light = 100 * Math.exp(-mid / 70);
  $("light").textContent = `Light ${light >= 1 ? Math.round(light) : light >= 0.01 ? light.toFixed(2) : "0"}%`;
  $("found").textContent = `Found ${foundCount} of ${C.length}`;
  document.body.classList.toggle("dark", mid > 180);

  requestAnimationFrame(frame);
}

addEventListener("resize", resize);
document.fonts.ready.then(() => { resize(); requestAnimationFrame(frame); });
