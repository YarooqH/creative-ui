// Pour-Over Timer: the coffee rising in the carafe is the progress bar.
// A small brew model runs the whole recipe ahead of time: the kettle pours
// on a schedule, the first 36 g soak into the grounds, and the rest drains
// through the bed in proportion to how much water sits on top of it. The
// carafe level, drips, bloom bubbles and stage text all read that model.

const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const END = 210, DT = 0.05, ABSORB = 36, K = 0.045;

// pour schedule: [from, to, grams per second]
const POURS = [[0, 10, 5], [45, 65, 6.5], [90, 108, 120 / 18]];
const pourRate = (t) => { for (const [a, b, r] of POURS) if (t >= a && t < b) return r; return 0; };

// precompute the brew
const N = Math.ceil(END / DT) + 1;
const POURED = new Float32Array(N), FREE = new Float32Array(N), CUP = new Float32Array(N), FLOW = new Float32Array(N);
{
  let poured = 0, free = 0, cup = 0;
  for (let i = 0; i < N; i++) {
    const t = i * DT;
    const p = pourRate(t) * DT;
    poured += p;
    const soak = Math.min(p, Math.max(0, ABSORB - (poured - p)));
    free += p - soak;
    const out = free * K * DT * (t < 45 ? 0.5 : 1);
    free -= out; cup += out;
    POURED[i] = poured; FREE[i] = free; CUP[i] = cup; FLOW[i] = out / DT;
  }
}
const at = (arr, t) => {
  const f = Math.max(0, Math.min(N - 1, t / DT)), i = Math.floor(f), j = Math.min(N - 1, i + 1);
  return arr[i] + (arr[j] - arr[i]) * (f - i);
};

const STEPS = [
  { until: 10, stage: "bloom", say: () => "Wet the grounds with 50 g." },
  { until: 45, stage: "bloom", say: (t) => `Let it bloom. Next pour in ${fmt(45 - t)}.` },
  { until: 65, stage: "pour", say: () => "Pour in slow circles to 180 g." },
  { until: 90, stage: "pour", say: (t) => `Let it settle. Next pour in ${fmt(90 - t)}.` },
  { until: 108, stage: "pour", say: () => "Pour to 300 g." },
  { until: END, stage: "drip", say: () => "Hands off. Let it draw down." },
];
const STAGE_END = { bloom: 45, pour: 108, drip: END };
const fmt = (s) => { s = Math.max(0, Math.ceil(s - 1e-6)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/* ---------- static bits ---------- */
const levelY = (g) => 554 - (g / 300) * 194;
for (const g of [100, 200, 300]) {
  const l = document.createElementNS(NS, "line");
  const y = levelY(g);
  l.setAttribute("x1", 250); l.setAttribute("x2", g === 200 ? 266 : 260);
  l.setAttribute("y1", y); l.setAttribute("y2", y);
  $("ticks").appendChild(l);
}
const steamPaths = [0, 1, 2].map(() => { const p = document.createElementNS(NS, "path"); $("steam").appendChild(p); return p; });

/* ---------- state ---------- */
let t = 0, running = false, done = false;
const go = $("go"), reset = $("reset");
function setRunning(v) {
  running = v;
  go.textContent = v ? "Pause" : t > 0 && !done ? "Resume" : done ? "Again" : "Start";
}
go.addEventListener("click", () => {
  if (done) { t = 0; done = false; drops.length = 0; }
  setRunning(!running);
});
reset.addEventListener("click", () => { t = 0; done = false; drops.length = 0; ripples.length = 0; setRunning(false); render(0, 0); sayStart(); });
addEventListener("keydown", (e) => { if (e.code === "Space" && e.target === document.body) { e.preventDefault(); go.click(); } });
function sayStart() { $("say").textContent = "18 g of coffee, 300 g of water. Press Start and pour."; }

/* ---------- particles ---------- */
const drops = [], ripples = [];
let dropAcc = 0;

function render(now, dt) {
  const time = now / 1000;
  const cup = at(CUP, t), free = at(FREE, t), flow = at(FLOW, t), poured = at(POURED, t);
  const pouring = running && pourRate(t) > 0 || (!running && pourRate(t) > 0 && t > 0);

  // carafe surface
  const y0 = levelY(cup);
  const amp = cup < 1 ? 0 : 1.2 + Math.min(3, flow * 0.5);
  let d = "", crema = "";
  for (let x = 50; x <= 350; x += 10) {
    const y = y0 + Math.sin(x * 0.045 + time * 2.6) * amp + Math.sin(x * 0.11 - time * 3.7) * amp * 0.4;
    d += (x === 50 ? "M" : "L") + x + " " + y.toFixed(2) + " ";
  }
  crema = d;
  $("water").setAttribute("d", cup < 0.3 ? "" : d + "L350 600 L50 600 Z");
  $("crema").setAttribute("d", cup < 0.3 ? "" : crema);

  // target notch for this stage
  const step = STEPS.find((s) => t < s.until) || STEPS[STEPS.length - 1];
  const ty = levelY(at(CUP, STAGE_END[step.stage]));
  $("target").setAttribute("d", t === 0 && !running ? "" : `M270 ${ty} L282 ${ty - 7} L282 ${ty + 7} Z`);

  // the bed in the cone rises with water sitting on it
  const soaked = Math.min(poured, ABSORB);
  const bloomRise = t > 10 && t < 45 ? Math.sin(Math.min(1, (t - 10) / 8) * Math.PI / 2) * 6 : 0;
  const bedY = 262 - soaked * 0.35 - Math.min(1, free / 150) * 70 - bloomRise;
  const bed = $("bed");
  const coneHalf = 96 * ((bedY - 170) <= 0 ? 1 : 1 - (bedY - 170) / 120 * 0.66);
  bed.setAttribute("cy", bedY.toFixed(1));
  bed.setAttribute("rx", Math.max(20, coneHalf).toFixed(1));
  bed.setAttribute("ry", Math.max(5, coneHalf * 0.19).toFixed(1));
  bed.setAttribute("fill", free > 8 ? "#5b321c" : "#4a2716");

  // bloom bubbles
  const bub = $("bubbles");
  bub.replaceChildren();
  if (t > 6 && t < 60) {
    const strength = t < 45 ? Math.min(1, (t - 6) / 6) : Math.max(0, 1 - (t - 45) / 15);
    for (let i = 0; i < 14; i++) {
      const ph = (time * 0.6 + i * 0.37) % 1;
      const a = i * 2.39, rr = (0.15 + ((i * 0.61) % 1) * 0.75) * coneHalf;
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", (200 + Math.cos(a) * rr).toFixed(1));
      c.setAttribute("cy", (bedY + Math.sin(a) * rr * 0.19).toFixed(1));
      c.setAttribute("r", (ph * 4.2 * strength).toFixed(2));
      c.setAttribute("opacity", ((1 - ph) * strength).toFixed(2));
      bub.appendChild(c);
    }
  }

  // kettle slides in to pour
  const kettleIn = pourRate(t) > 0 && (running || t > 0) ? 1 : 0;
  kettle.v += (kettleIn - kettle.v) * (1 - Math.exp(-dt * 6));
  const kx = (1 - kettle.v) * 140, ky = (1 - kettle.v) * -90;
  $("kettle").setAttribute("transform", `translate(${kx.toFixed(1)} ${ky.toFixed(1)})`);
  const stream = $("stream");
  if (kettleIn && kettle.v > 0.85) {
    const sx = 268, sy = 76;
    const swirl = Math.sin(time * 2.4) * 34, ex = 200 + swirl;
    stream.setAttribute("d", `M${sx} ${sy} C${sx - 8} ${sy + 30} ${ex + 6} ${bedY - 60} ${ex} ${bedY}`);
    stream.setAttribute("stroke-width", (3.4 + Math.sin(time * 19) * 0.4).toFixed(2));
  } else stream.setAttribute("d", "");

  // steam off the cone once hot water is in
  const steam = Math.min(1, poured / 40) * (done ? 0.5 : 1);
  $("steam").setAttribute("opacity", (0.22 * steam).toFixed(3));
  steamPaths.forEach((p, i) => {
    const x0 = 160 + i * 40, ph = time * 0.7 + i * 1.7;
    let s = `M${x0} 150`;
    for (let k = 1; k <= 6; k++) s += ` L${(x0 + Math.sin(ph + k * 0.9) * (6 + k * 2)).toFixed(1)} ${150 - k * 18}`;
    p.setAttribute("d", s);
  });

  // drips from the cone tip
  if (running) {
    dropAcc += flow * dt * 0.55;
    while (dropAcc > 1) { dropAcc -= 1; drops.push({ y: 320, v: 40 + Math.random() * 20, x: 200 + (Math.random() - 0.5) * 2 }); }
  }
  const dg = $("drips");
  dg.replaceChildren();
  if (flow > 2.2) {
    const s = document.createElementNS(NS, "rect");
    const w = Math.min(4, 1 + (flow - 2.2) * 0.6);
    s.setAttribute("x", 200 - w / 2); s.setAttribute("y", 318); s.setAttribute("width", w); s.setAttribute("height", Math.max(0, y0 - 318));
    dg.appendChild(s);
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const p = drops[i];
    p.v += 900 * dt; p.y += p.v * dt;
    if (p.y >= y0 - 1 || p.y > 556) { drops.splice(i, 1); if (cup > 0.3) ripples.push({ x: p.x, y: y0, r: 2, a: 0.8 }); continue; }
    const e = document.createElementNS(NS, "ellipse");
    e.setAttribute("cx", p.x); e.setAttribute("cy", p.y.toFixed(1)); e.setAttribute("rx", 2.6); e.setAttribute("ry", 3.6);
    dg.appendChild(e);
  }
  const rg = $("ripples");
  rg.replaceChildren();
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += dt * 40; r.a -= dt * 1.1;
    if (r.a <= 0) { ripples.splice(i, 1); continue; }
    const e = document.createElementNS(NS, "ellipse");
    e.setAttribute("cx", r.x); e.setAttribute("cy", y0.toFixed(1)); e.setAttribute("rx", r.r.toFixed(1)); e.setAttribute("ry", (r.r * 0.22).toFixed(1));
    e.setAttribute("opacity", r.a.toFixed(2));
    rg.appendChild(e);
  }

  // readouts
  $("time").textContent = fmt(t);
  $("poured").textContent = Math.round(poured);
  $("cup").textContent = Math.round(cup);
  for (const li of document.querySelectorAll(".stages li")) {
    const s = li.dataset.s, endT = STAGE_END[s];
    li.classList.toggle("on", (step.stage === s && !done && (t > 0 || running)) || (t === 0 && !running && s === "bloom"));
    li.classList.toggle("done", t >= endT);
  }
  if (t > 0 || running) $("say").textContent = done ? "Ready. Pour yourself a cup." : step.say(t);
}
const kettle = { v: 0 };

let prev = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  if (running) {
    t += dt * (window.__brewSpeed || 1);
    if (t >= END) { t = END; done = true; setRunning(false); }
  }
  render(now, dt);
  requestAnimationFrame(tick);
}
document.fonts.ready.then(() => { prev = performance.now(); requestAnimationFrame(tick); });
