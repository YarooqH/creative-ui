// Day 36 · Dream Path
// A remix of One Stroke Settings (the bristle brush, with width from pointer
// speed) and Wandering Doors (the fog plain, coral-now-persimmon doorframes and
// skies that change as you pass through them).
//
// Drag across the moonlit plain to paint one stroke. The brush is painted into
// a canvas texture laid over the ground. Wherever the stroke slowed down or
// paused, it pressed thick; those swellings become doors that rise out of the
// fog. Then a small wanderer walks the line, opening each door as they reach it,
// and the night beyond it takes over the sky.

import * as THREE from "three";

const canvas = document.getElementById("plain");
const paintBtn = document.getElementById("paint");
const clearBtn = document.getElementById("clear");
const countEl = document.getElementById("n");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const MOON = "#f3e9cf", PERSIMMON = "#ec6a2c";

/* ---------- The brush, from One Stroke Settings ---------- */

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

function resample(pts, step = 1.4) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t) });
    }
  }
  if (pts.length) out.push({ ...pts[pts.length - 1] });
  return out;
}

// One stroke as a core plus nine bristles that run dry towards the end.
function paint(ctx, samples, { ink, alpha = 1, seed = 0, dry = 0.34, wet = 0.4 }) {
  const n = samples.length;
  if (n < 2) return;
  ctx.save();
  ctx.fillStyle = ink;
  ctx.globalAlpha = alpha * 0.08 * wet;
  ctx.beginPath();
  for (let i = 0; i < n; i += 3) {
    const s = samples[i], r = s.w * (0.62 + wet * 0.5);
    ctx.moveTo(s.x + r, s.y); ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.globalAlpha = alpha;
  const B = 9;
  for (let b = -1; b < B; b++) {
    const core = b < 0;
    const off = core ? 0 : (b / (B - 1) - 0.5) * 0.84;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const s = samples[i];
      const p = samples[Math.min(n - 1, i + 1)], q = samples[Math.max(0, i - 1)];
      let nx = -(p.y - q.y), ny = p.x - q.x;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      const along = i / n;
      if (core) { if (vnoise(i * 0.05 + seed) < dry * Math.pow(along, 3) * 0.9) continue; }
      else {
        const thr = dry * (0.18 + 0.82 * Math.pow(along, 1.3)) * (0.55 + Math.abs(off) * 1.5);
        if (vnoise(i * 0.09 + b * 17.3 + seed) < thr) continue;
      }
      const r = s.w * (core ? 0.3 : 0.19 * (0.8 + 0.4 * vnoise(i * 0.2 + b * 3.1)));
      const x = s.x + nx * off * s.w, y = s.y + ny * off * s.w;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- Skies, from Wandering Doors, retuned to night ---------- */

const SKIES = [
  { top: "#050b1c", hor: "#2c4777", ground: "#33476e", moon: 1.0, stars: 1.0 }, // night blue
  { top: "#0f1d3e", hor: "#b5603d", ground: "#54485c", moon: 0.7, stars: 0.4 }, // persimmon glow
  { top: "#13244a", hor: "#5a6a86", ground: "#46556f", moon: 1.0, stars: 0.2 }, // moonlit fog
  { top: "#020409", hor: "#1a2d55", ground: "#22345a", moon: 0.5, stars: 1.3 }, // deep night
  { top: "#1f3260", hor: "#9a6a5c", ground: "#585a72", moon: 0.3, stars: 0.0 }, // cream dawn
  { top: "#0b1630", hor: "#6d4569", ground: "#44405f", moon: 0.9, stars: 0.7 }, // plum hour
];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500);
scene.fog = new THREE.Fog(new THREE.Color(SKIES[0].hor), 30, 110);

const skyU = {
  uTop: { value: new THREE.Color(SKIES[0].top) },
  uHor: { value: new THREE.Color(SKIES[0].hor) },
  uMoon: { value: 1 },
  uStars: { value: 1 },
};
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uTop, uHor; uniform float uMoon, uStars;
    varying vec3 vDir;
    float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    void main() {
      vec3 d = normalize(vDir);
      float h = clamp(d.y, 0.0, 1.0);
      vec3 col = mix(uHor, uTop, smoothstep(-0.02, 0.4, d.y));
      vec3 m = normalize(vec3(0.2, 0.13, -1.0));
      float s = max(dot(d, m), 0.0);
      col += vec3(0.95, 0.91, 0.81) * uMoon * (smoothstep(0.99988, 0.99992, s) * 1.1 + pow(s, 400.0) * 0.35 + pow(s, 30.0) * 0.08);
      float st = step(0.9968, hash(floor(d * 300.0))) * smoothstep(0.02, 0.3, h);
      col += st * uStars * 0.8;
      gl_FragColor = vec4(col, 1.0);
    }`,
}));
scene.add(sky);

const hemi = new THREE.HemisphereLight("#9fb3d9", "#1a2440", 1.15);
scene.add(hemi);
const moonLight = new THREE.DirectionalLight("#f6ecd2", 1.4);
moonLight.position.set(14, 12, -30);
scene.add(moonLight);

/* ---------- Ground and the ink layer ---------- */

const swell = (x, z) => Math.sin(x * 0.11) * 0.3 + Math.sin(z * 0.08 + x * 0.05) * 0.35;
const groundGeo = new THREE.PlaneGeometry(900, 900, 180, 180);
groundGeo.rotateX(-Math.PI / 2);
{
  const p = groundGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, swell(p.getX(i), p.getZ(i)));
  groundGeo.computeVertexNormals();
}
const groundMat = new THREE.MeshLambertMaterial({ color: SKIES[0].ground });
scene.add(new THREE.Mesh(groundGeo, groundMat));

const SIZE = 44; // the paintable square of plain, in world units
const PX = 2048; // ink texture resolution
const toPx = PX / SIZE;
const ink = document.createElement("canvas");
ink.width = ink.height = PX;
const ictx = ink.getContext("2d");
const inkTex = new THREE.CanvasTexture(ink);
inkTex.colorSpace = THREE.SRGBColorSpace;
inkTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
const inkGeo = new THREE.PlaneGeometry(SIZE, SIZE, 88, 88);
inkGeo.rotateX(-Math.PI / 2);
{
  const p = inkGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, swell(p.getX(i), p.getZ(i)) + 0.02);
  inkGeo.computeVertexNormals();
}
const inkMesh = new THREE.Mesh(inkGeo, new THREE.MeshBasicMaterial({ map: inkTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
scene.add(inkMesh);
// A finished stroke settles to a faint trail when the next one begins.
const old = document.createElement("canvas");
old.width = old.height = PX;
const octx = old.getContext("2d");

const worldToPx = (x, z) => ({ x: (x + SIZE / 2) * toPx, y: (z + SIZE / 2) * toPx });
const pxToWorld = (p) => ({ x: p.x / toPx - SIZE / 2, z: p.y / toPx - SIZE / 2 });

/* ---------- Doors ---------- */

const frameMat = new THREE.MeshLambertMaterial({ color: PERSIMMON, emissive: "#5c1e05" });
const leafMat = new THREE.MeshLambertMaterial({ color: MOON, emissive: "#5a4a33" });
const postGeo = new THREE.BoxGeometry(0.14, 2.3, 0.2);
const lintelGeo = new THREE.BoxGeometry(1.5, 0.18, 0.22);
const leafGeo = new THREE.BoxGeometry(0.6, 2.1, 0.05);
leafGeo.translate(0.3, 1.05, 0);
const glowGeo = new THREE.PlaneGeometry(1.24, 2.1);
glowGeo.translate(0, 1.05, 0);

function makeDoor() {
  const g = new THREE.Group();
  const l = new THREE.Mesh(postGeo, frameMat); l.position.set(-0.68, 1.15, 0);
  const r = new THREE.Mesh(postGeo, frameMat); r.position.set(0.68, 1.15, 0);
  const t = new THREE.Mesh(lintelGeo, frameMat); t.position.set(0, 2.3, 0);
  const left = new THREE.Mesh(leafGeo, leafMat); left.position.set(-0.62, 0.02, 0);
  const right = new THREE.Mesh(leafGeo, leafMat); right.position.set(0.62, 0.02, 0); right.scale.x = -1;
  const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color: "#ffd9a8", transparent: true, opacity: 0, fog: false, depthWrite: false }));
  g.add(l, r, t, left, right, glow);
  g.userData = { left, right, glow, open: 0, rise: 0 };
  g.visible = false;
  scene.add(g);
  return g;
}
const doors = Array.from({ length: 8 }, makeDoor);

/* ---------- The wanderer ---------- */

const walker = new THREE.Group();
{
  const mat = new THREE.MeshLambertMaterial({ color: MOON, emissive: "#6b5838" });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.42, 4, 10), mat);
  body.position.y = 0.38;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), mat);
  head.position.y = 0.86;
  const lamp = new THREE.PointLight("#ffbf80", 3.2, 5, 1.6);
  lamp.position.set(0.22, 0.6, 0.1);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffcf96" }));
  bulb.position.copy(lamp.position);
  walker.add(body, head, lamp, bulb);
  walker.scale.setScalar(1.6);
  walker.visible = false;
  scene.add(walker);
}

/* ---------- Strokes ---------- */

let stroke = null; // { pts: [{x,y,w,t}] in ink px, samples, path (world), doors: [{s, door}], walked, done }
let opened = 0;
const BASE_W = 13; // brush width in ink px at an ordinary pace

function settleOld() {
  octx.globalCompositeOperation = "destination-out";
  octx.fillStyle = "rgb(0 0 0 / 0.55)";
  octx.fillRect(0, 0, PX, PX);
  octx.globalCompositeOperation = "source-over";
  octx.drawImage(ink, 0, 0);
  // the old stroke ends up as a cream ghost
  octx.globalCompositeOperation = "source-atop";
  octx.fillStyle = "rgb(243 233 207 / 0.35)";
  octx.fillRect(0, 0, PX, PX);
  octx.globalCompositeOperation = "source-over";
}
function redrawInk() {
  ictx.clearRect(0, 0, PX, PX);
  ictx.globalAlpha = 0.5;
  ictx.drawImage(old, 0, 0);
  ictx.globalAlpha = 1;
  if (stroke && stroke.pts.length > 1) {
    stroke.samples = resample(stroke.pts);
    paint(ictx, stroke.samples, { ink: PERSIMMON, seed: stroke.seed });
  }
  inkTex.needsUpdate = true;
}
let dirty = false;
const markDirty = () => { dirty = true; };

function beginStroke() {
  if (stroke) { redrawInk(); settleOld(); }
  for (const d of doors) { d.visible = false; d.userData.open = 0; d.userData.rise = 0; }
  walker.visible = false;
  stroke = { pts: [], seed: Math.random() * 100, walked: 0, done: false, lastT: performance.now() };
}
function addPoint(p, now) {
  const last = stroke.pts[stroke.pts.length - 1];
  if (last) {
    const d = Math.hypot(p.x - last.x, p.y - last.y);
    if (d < 3) return;
    const speed = d / Math.max(8, now - stroke.lastT); // ink px per ms
    const w = BASE_W * clamp(2.0 - speed * 0.55, 0.45, 2.0);
    stroke.pts.push({ x: p.x, y: p.y, w: lerp(last.w, w, 0.5) });
  } else stroke.pts.push({ x: p.x, y: p.y, w: BASE_W * 1.6 });
  stroke.lastT = now;
  markDirty();
}
// Holding still presses the brush into the ground: the last point swells.
function press(now) {
  const last = stroke.pts[stroke.pts.length - 1];
  if (!last || now - stroke.lastT < 110) return;
  const grown = Math.min(BASE_W * 3.1, last.w + BASE_W * 0.06);
  if (grown !== last.w) { last.w = grown; last.pressed = true; markDirty(); }
}

function endStroke() {
  dirty = false;
  redrawInk();
  if (!stroke || stroke.pts.length < 4) { stroke = null; redrawInk(); return; }
  stroke.samples = resample(stroke.pts);
  // The walking path in world units, with arc length.
  const S = stroke.samples;
  const path = [];
  let acc = 0;
  for (let i = 0; i < S.length; i += 2) {
    const w = pxToWorld(S[i]);
    if (path.length) acc += Math.hypot(w.x - path[path.length - 1].x, w.z - path[path.length - 1].z);
    path.push({ x: w.x, z: w.z, s: acc, w: S[i].w });
  }
  stroke.path = path;
  stroke.length = acc;
  // Doors stand where the stroke pressed thick: local width peaks, well apart.
  const sites = [];
  const peaks = path.map((p, i) => ({ i, w: p.w })).filter(({ i, w }) => w > BASE_W * 1.55 && path[i].s > 1.5 && path[i].s < acc - 0.8
    && w >= (path[i - 2]?.w ?? 0) && w >= (path[i + 2]?.w ?? 0)).sort((a, b) => b.w - a.w);
  for (const p of peaks) if (sites.every((q) => Math.abs(path[q].s - path[p.i].s) > 3.2)) sites.push(p.i);
  if (sites.length < 2) { // a quick, even stroke still gets a door every so often
    for (let s = 4; s < acc - 1; s += 6) {
      const i = path.findIndex((p) => p.s >= s);
      if (sites.every((q) => Math.abs(path[q].s - s) > 3.2)) sites.push(i);
    }
  }
  sites.sort((a, b) => a - b);
  stroke.doors = sites.slice(0, doors.length).map((i, k) => {
    const d = doors[k], p = path[i];
    const a = path[Math.max(0, i - 3)], b = path[Math.min(path.length - 1, i + 3)];
    d.position.set(p.x, swell(p.x, p.z), p.z);
    d.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
    d.visible = true;
    d.userData.open = 0;
    d.userData.rise = -k * 0.18; // rise one after another
    d.userData.done = false;
    return { s: p.s, door: d };
  });
  stroke.walked = -0.9; // a short pause while the doors rise
  walker.position.set(path[0].x, swell(path[0].x, path[0].z), path[0].z);
  walker.rotation.y = Math.atan2(path[4].x - path[0].x, path[4].z - path[0].z);
  stroke.done = true;
  walker.visible = true;
}

/* ---------- Pointer ---------- */

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const flatGround = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
function groundPoint(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(flatGround, hit)) return null;
  const x = clamp(hit.x, -SIZE / 2 + 1, SIZE / 2 - 1), z = clamp(hit.z, -SIZE / 2 + 1, SIZE / 2 - 1);
  return worldToPx(x, z);
}
let drawing = false;
canvas.addEventListener("pointerdown", (e) => {
  const p = groundPoint(e);
  if (!p) return;
  canvas.setPointerCapture(e.pointerId);
  demo = null;
  drawing = true;
  beginStroke();
  addPoint(p, performance.now());
});
canvas.addEventListener("pointermove", (e) => {
  if (!drawing) return;
  const p = groundPoint(e);
  if (p) addPoint(p, performance.now());
});
const finish = () => { if (drawing) { drawing = false; endStroke(); } };
canvas.addEventListener("pointerup", finish);
canvas.addEventListener("pointercancel", finish);

/* ---------- Paint button: a stroke that paints itself, pausing three times ---------- */

let demo = null;
function startDemo() {
  drawing = false;
  beginStroke();
  const k = Math.random() * 10;
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const z = lerp(12, -15, t);
    const x = Math.sin(t * 5.2 + k) * 5.5 + Math.sin(t * 2.1 + k * 2) * 3 + lerp(-3, 3, t);
    pts.push(worldToPx(x, z));
  }
  const holds = [0.24, 0.52, 0.8].map((h) => Math.round(h * 120));
  demo = { pts, i: 0, f: 0, hold: 0, holds, t: performance.now() };
}
paintBtn.addEventListener("click", startDemo);
clearBtn.addEventListener("click", () => {
  demo = null; drawing = false; stroke = null;
  octx.clearRect(0, 0, PX, PX);
  for (const d of doors) d.visible = false;
  walker.visible = false;
  redrawInk();
});
function stepDemo(now, dt) {
  // Move the pen about 70 points a second, holding still for a moment at each door site.
  if (demo.hold > 0) {
    demo.hold -= dt;
    const last = stroke.pts[stroke.pts.length - 1];
    last.w = Math.min(BASE_W * 3.1, last.w + BASE_W * 4 * dt);
    markDirty();
    return;
  }
  demo.f += dt * (reduceMotion ? 1000 : 70);
  while (demo.i < Math.min(demo.pts.length, Math.floor(demo.f))) {
    const prev = stroke.pts[stroke.pts.length - 1];
    const d = prev ? Math.hypot(demo.pts[demo.i].x - prev.x, demo.pts[demo.i].y - prev.y) : 0;
    stroke.lastT = now - d / 1.6; // as if drawn at a steady 1.6 px/ms
    addPoint(demo.pts[demo.i], now);
    if (demo.holds.includes(demo.i++)) { demo.hold = reduceMotion ? 0 : 0.45; demo.f = demo.i; return; }
  }
  if (demo.i >= demo.pts.length) { demo = null; redrawInk(); endStroke(); }
}

/* ---------- Sky change ---------- */

let skyNow = 0, fade = null;
const cA = new THREE.Color(), cB = new THREE.Color();
function nextSky() {
  const a = SKIES[skyNow];
  skyNow = (skyNow + 1) % SKIES.length;
  fade = { a, b: SKIES[skyNow], t: 0 };
}
function blend(k) {
  const { a, b } = fade;
  skyU.uTop.value.copy(cA.set(a.top)).lerp(cB.set(b.top), k);
  skyU.uHor.value.copy(cA.set(a.hor)).lerp(cB.set(b.hor), k);
  groundMat.color.copy(cA.set(a.ground)).lerp(cB.set(b.ground), k);
  skyU.uMoon.value = lerp(a.moon, b.moon, k);
  skyU.uStars.value = lerp(a.stars, b.stars, k);
  scene.fog.color.copy(skyU.uHor.value);
}

/* ---------- Frame ---------- */

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  const narrow = camera.aspect < 0.9;
  camera.fov = narrow ? 62 : 42;
  camera.position.set(0, narrow ? 21 : 12.5, narrow ? 28 : 27);
  camera.lookAt(0, narrow ? 0 : 1.5, narrow ? -4 : -9);
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

const at = (s) => { // position and heading on the path at arc length s
  const P = stroke.path;
  let lo = 0, hi = P.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (P[m].s < s) lo = m + 1; else hi = m; }
  const b = P[lo], a = P[Math.max(0, lo - 1)];
  const t = b.s === a.s ? 0 : (s - a.s) / (b.s - a.s);
  return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), dir: Math.atan2(b.x - a.x, b.z - a.z) };
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (demo) stepDemo(now, dt);
  else if (drawing) press(now);

  if (stroke && stroke.done) {
    for (const { door } of stroke.doors) {
      const u = door.userData;
      u.rise = Math.min(1, u.rise + dt / (reduceMotion ? 0.01 : 0.7));
      const r = clamp(u.rise, 0, 1);
      door.scale.set(1.5, 1.5 * Math.max(0.001, r * r * (3 - 2 * r)), 1.5);
    }
    if (stroke.walked < stroke.length) {
      // Walk, slowing to a dawdle just before each closed door.
      const nextDoor = stroke.doors.find((d) => !d.door.userData.done);
      const gap = nextDoor ? nextDoor.s - stroke.walked : 99;
      const pace = gap > 0 && gap < 1.4 ? lerp(1.1, 3.0, gap / 1.4) : 3.0;
      stroke.walked += dt * (reduceMotion ? 6 : pace);
      if (stroke.walked > 0) {
        const p = at(Math.min(stroke.walked, stroke.length));
        walker.position.set(p.x, swell(p.x, p.z) + Math.abs(Math.sin(stroke.walked * 5)) * 0.06, p.z);
        walker.rotation.y = p.dir;
      }
    }
    for (const d of stroke.doors) {
      const u = d.door.userData;
      const gap = d.s - stroke.walked;
      // The leaves swing open as the wanderer comes within reach.
      const want = gap < 1.3 ? 1 : 0;
      u.open += (want - u.open) * (1 - Math.exp(-dt * 4));
      u.left.rotation.y = -u.open * 1.7;
      u.right.rotation.y = u.open * 1.7;
      u.glow.material.opacity = u.open * 0.85 * (gap > -0.8 ? 1 : 0.4);
      if (!u.done && gap < 0) { u.done = true; opened++; countEl.textContent = opened; nextSky(); }
    }
  }
  if (fade) {
    fade.t = Math.min(1, fade.t + dt / (reduceMotion ? 0.01 : 1.8));
    blend(fade.t * fade.t * (3 - 2 * fade.t));
    if (fade.t >= 1) fade = null;
  }
  if (dirty) { dirty = false; redrawInk(); }
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
redrawInk();
requestAnimationFrame(frame);
// Begin with one painted path so the plain is never empty.
setTimeout(startDemo, 700);
