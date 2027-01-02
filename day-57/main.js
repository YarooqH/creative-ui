// Wax Seal: a hold-to-confirm button. While you hold, wax drips and pools
// (the pool is the progress). Let go early and it melts back. Hold to the
// end and a brass seal comes down, presses a monogram into the wax and
// lifts away; then the wax cools, its gloss fading from wet to matte.

const cv = document.getElementById("wax");
const g = cv.getContext("2d");
const btn = document.getElementById("hold");
const state = document.getElementById("state");
const again = document.getElementById("again");
const S = 240, C = S / 2, R = 62;   // canvas size, centre, full pool radius

let dpr = 1;
function resize() { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = cv.height = S * dpr; }
resize();

let holding = false, p = 0, phase = "idle", t0 = 0, cool = 0;
const drops = [];
// a fixed wobble for the pool edge, so it looks poured, not drawn
const lobes = Array.from({ length: 9 }, (_, i) => ({ a: Math.random() * 6.28, k: 2 + i, amp: 0.02 + Math.random() * 0.05 }));
const blobs = Array.from({ length: 7 }, () => ({ a: Math.random() * 6.28, r: 0.86 + Math.random() * 0.1, s: 0.16 + Math.random() * 0.12 }));

function start(e) {
  if (phase !== "idle") return;
  holding = true;
  if (e && e.pointerId !== undefined) btn.setPointerCapture(e.pointerId);
  state.textContent = "Keep holding…";
}
function stop() {
  if (!holding) return;
  holding = false;
  if (phase === "idle" && p < 1 && p > 0) state.textContent = "Not quite. Hold until the seal comes down.";
}
function reset() {
  phase = "idle"; p = 0; cool = 0; drops.length = 0;
  btn.disabled = false; again.classList.remove("show"); btn.focus();
  state.textContent = "Press and hold the circle to seal the letter.";
  state.classList.remove("done");
}
btn.addEventListener("pointerdown", start);
btn.addEventListener("pointerup", stop);
btn.addEventListener("pointercancel", stop);
btn.addEventListener("lostpointercapture", stop);
btn.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } });
btn.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") stop(); });
btn.addEventListener("click", (e) => e.preventDefault());
again.addEventListener("click", reset);

const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgb = (c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const HOT = [150, 38, 54], MATTE = [112, 28, 40], DEEP = [70, 14, 24];
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

function poolPath(r, time, wob) {
  g.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    let k = 1;
    for (const l of lobes) k += Math.sin(a * l.k + l.a + time * wob * 0.8) * l.amp * (0.5 + wob);
    const x = C + Math.cos(a) * r * k, y = C + Math.sin(a) * r * k;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  const time = now / 1000;

  if (phase === "idle") {
    if (holding) { p = Math.min(1, p + dt / 1.6); if (p >= 1) { phase = "stamp"; t0 = time; holding = false; state.textContent = "Sealing…"; } }
    else p = Math.max(0, p - dt / 0.7);
    // drips from the stick while holding
    if (holding && Math.random() < dt * 9) drops.push({ x: C + (Math.random() - 0.5) * 14, z: 1, v: 0 });
  }
  if (phase === "stamp" && time - t0 > 1.5) { phase = "cooling"; t0 = time; state.textContent = "Cooling…"; }
  if (phase === "cooling") { cool = Math.min(1, (time - t0) / 2.6); if (cool >= 1) { phase = "sealed"; btn.disabled = true; again.classList.add("show"); state.textContent = "Sealed. Ready to send."; state.classList.add("done"); } }
  if (phase === "sealed") cool = 1;

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, S, S);

  const sealed = phase === "stamp" || phase === "cooling" || phase === "sealed";
  const st = phase === "stamp" ? time - t0 : sealed ? 9 : 0;
  const pressed = sealed && st > 0.55;

  // the target ring, faint, until there is wax
  if (p < 0.98 && !sealed) {
    g.strokeStyle = `rgba(124, 31, 43, ${0.35 * (1 - p)})`; g.lineWidth = 2; g.setLineDash([3, 6]);
    g.beginPath(); g.arc(C, C, R, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = `rgba(90, 68, 48, ${0.9 * (1 - p * 1.6)})`; g.font = '700 15px "Urbanist"'; g.textAlign = "center"; g.textBaseline = "middle";
    if (p < 0.6) g.fillText("Hold", C, C);
  }

  // the pool
  const r = sealed ? R * (pressed ? 1.12 : 1) : R * easeOut(p);
  if (r > 1) {
    const col = sealed ? mix(HOT, MATTE, cool) : HOT;
    const wob = sealed ? (pressed ? 0 : 0.3) : 1;
    // soft shadow on the paper
    g.save(); g.translate(1.5, 3); poolPath(r, time, wob); g.fillStyle = "rgba(60, 20, 10, 0.25)"; g.filter = "blur(4px)"; g.fill(); g.restore(); g.filter = "none";
    poolPath(r, time, wob);
    const body = g.createRadialGradient(C - r * 0.3, C - r * 0.35, r * 0.1, C, C, r * 1.05);
    body.addColorStop(0, rgb(mix(col, [200, 80, 90], 0.35 * (1 - cool))));
    body.addColorStop(0.6, rgb(col));
    body.addColorStop(1, rgb(mix(col, DEEP, 0.6)));
    g.fillStyle = body; g.fill();
    // squeezed-out lumps at the rim once pressed
    if (pressed) for (const b of blobs) {
      const x = C + Math.cos(b.a) * r * b.r, y = C + Math.sin(b.a) * r * b.r;
      g.fillStyle = rgb(mix(col, DEEP, 0.25)); g.beginPath(); g.arc(x, y, r * b.s, 0, 7); g.fill();
    }
    // the impression
    if (pressed) {
      const ir = R * 0.78;
      // sunken disc
      const sunk = g.createRadialGradient(C + 4, C + 5, ir * 0.2, C, C, ir);
      sunk.addColorStop(0, rgb(mix(col, DEEP, 0.15))); sunk.addColorStop(1, rgb(mix(col, DEEP, 0.45)));
      g.fillStyle = sunk; g.beginPath(); g.arc(C, C, ir, 0, 7); g.fill();
      // raised rim ring
      g.lineWidth = 5; g.strokeStyle = rgb(mix(col, [210, 90, 100], 0.25)); g.beginPath(); g.arc(C - 1, C - 1, ir + 2, Math.PI * 0.9, Math.PI * 1.9); g.stroke();
      g.strokeStyle = rgb(mix(col, DEEP, 0.55)); g.beginPath(); g.arc(C + 1, C + 1, ir + 2, -0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
      // monogram, embossed: highlight up-left, shadow down-right
      g.textAlign = "center"; g.textBaseline = "middle"; g.font = 'italic 64px "IM Fell English"';
      g.fillStyle = rgb(mix(col, DEEP, 0.7)); g.fillText("E", C + 2, C + 6);
      g.fillStyle = rgb(mix(col, [230, 120, 120], 0.3 * (1 - cool * 0.5))); g.fillText("E", C - 1.5, C + 2);
      g.fillStyle = rgb(col); g.fillText("E", C, C + 4);
      // dotted border inside the ring
      g.fillStyle = rgb(mix(col, [220, 110, 110], 0.25));
      for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; g.beginPath(); g.arc(C + Math.cos(a) * ir * 0.84, C + Math.sin(a) * ir * 0.84, 1.6, 0, 7); g.fill(); }
    }
    // gloss: a wet highlight that fades as it cools
    const gloss = sealed ? 1 - cool : 1;
    if (gloss > 0.01) {
      g.save(); poolPath(r, time, wob); g.clip();
      const hl = g.createRadialGradient(C - r * 0.42, C - r * 0.48, 0, C - r * 0.42, C - r * 0.48, r * 0.55);
      hl.addColorStop(0, `rgba(255, 235, 235, ${0.75 * gloss})`); hl.addColorStop(0.3, `rgba(255, 210, 210, ${0.25 * gloss})`); hl.addColorStop(1, "rgba(255, 210, 210, 0)");
      g.fillStyle = hl; g.fillRect(0, 0, S, S);
      g.strokeStyle = `rgba(255, 230, 230, ${0.35 * gloss})`; g.lineWidth = 2.5;
      g.beginPath(); g.arc(C, C, r * 0.86, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
      g.restore();
    }
    // matte: a fine grain once cool
    if (cool > 0.2) {
      g.save(); poolPath(r, time, wob); g.clip();
      g.fillStyle = `rgba(30, 5, 10, ${0.08 * cool})`;
      for (let k = 0; k < 160; k++) { const a = k * 2.399, rr = Math.sqrt(k / 160) * r; g.fillRect(C + Math.cos(a) * rr, C + Math.sin(a) * rr, 1.2, 1.2); }
      g.restore();
    }
  }

  // drips falling toward the paper
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.v += dt * 3.2; d.z -= d.v * dt;
    if (d.z <= 0) { drops.splice(i, 1); continue; }
    const sc = 1 + d.z * 1.8;
    g.fillStyle = rgb(HOT); g.beginPath(); g.ellipse(d.x + d.z * 30, C - d.z * 60, 5 * sc, 6 * sc, 0, 0, 7); g.fill();
    g.fillStyle = "rgba(255, 220, 220, 0.6)"; g.beginPath(); g.arc(d.x + d.z * 30 - 2 * sc, C - d.z * 60 - 2 * sc, 1.6 * sc, 0, 7); g.fill();
  }

  // the brass seal: comes down, presses, lifts away
  if (phase === "stamp") {
    let z;   // height above the paper, 0 = pressed
    if (st < 0.5) z = 1 - easeOut(st / 0.5);
    else if (st < 0.8) z = 0;
    else z = Math.min(1, (st - 0.8) / 0.5) ** 2 * 0.8;
    const squash = st > 0.45 && st < 0.8 ? 0.96 : 1;
    const sr = R * 0.86 * (1 + z * 0.55) * squash, cx = C + z * 26, cy = C - z * 40;
    const alpha = st > 0.95 ? Math.max(0, 1 - (st - 0.95) / 0.35) : 1;
    g.globalAlpha = alpha;
    // its shadow on the wax, tighter as it nears
    g.fillStyle = `rgba(30, 10, 5, ${0.35 * (1 - z * 0.5)})`;
    g.beginPath(); g.ellipse(C + 6 + z * 18, C + 8 + z * 26, R * 0.9 * (1 + z * 0.3), R * 0.9 * (1 + z * 0.3), 0, 0, 7); g.fill();
    // knurled brass disc
    const br = g.createRadialGradient(cx - sr * 0.4, cy - sr * 0.45, sr * 0.1, cx, cy, sr);
    br.addColorStop(0, "#f2dc9a"); br.addColorStop(0.45, "#c9a24c"); br.addColorStop(1, "#6e5420");
    g.fillStyle = br; g.beginPath(); g.arc(cx, cy, sr, 0, 7); g.fill();
    g.strokeStyle = "rgba(80, 58, 20, 0.6)"; g.lineWidth = 1.4;
    for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * sr * 0.9, cy + Math.sin(a) * sr * 0.9); g.lineTo(cx + Math.cos(a) * sr, cy + Math.sin(a) * sr); g.stroke(); }
    // the turned wooden handle seen from above
    const hr = sr * 0.5;
    const wd = g.createRadialGradient(cx - hr * 0.4, cy - hr * 0.4, 1, cx, cy, hr);
    wd.addColorStop(0, "#7a4a2a"); wd.addColorStop(1, "#3c2414");
    g.fillStyle = wd; g.beginPath(); g.arc(cx, cy, hr, 0, 7); g.fill();
    g.globalAlpha = 1;
  }

  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => requestAnimationFrame(frame));
