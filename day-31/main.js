// Day 31 · Monument Type
// Five letters, each as tall as a building, stand in a row on a travertine
// plaza. The camera looks down from behind the sun, so the letters themselves
// are foreshortened and the word is easiest to read in their shadows, which
// run away up the plaza. Dragging moves the sun: sideways swings the shadows
// like a sundial, down stretches them long. The letters are real glyph outlines
// from Big Shoulders Display (glyphs.json), extruded into stone.

import * as THREE from "three";

const canvas = document.getElementById("scene");
const noonBtn = document.getElementById("noon");
const timeEl = document.getElementById("time");
const ampmEl = document.getElementById("ampm");
const altEl = document.getElementById("alt");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const COLORS = { stone: "#e9dcc6", vermilion: "#d2401f", plum: "#3d1f3a" };

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const haze = new THREE.Color("#e6d6c4");
scene.background = haze;
scene.fog = new THREE.Fog(haze, 34, 70);
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
const LOOK = new THREE.Vector3(0, 0, -6.2);

let seed = 31;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---------- Travertine: cream stone with long pitted bands, laid in big slabs ---------- */

function travertine() {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = COLORS.stone;
  g.fillRect(0, 0, S, S);
  // Slabs: 3 × 3 units of plaza per texture tile, so each slab is 1/3 of the canvas
  // with its own slight shade and bedding direction.
  const n = 3, w = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x0 = i * w, y0 = j * w;
    g.save();
    g.beginPath();
    g.rect(x0, y0, w, w);
    g.clip();
    const tone = (rand() - 0.5) * 14;
    g.fillStyle = `rgb(${233 + tone} ${220 + tone} ${198 + tone * 0.8})`;
    g.fillRect(x0, y0, w, w);
    // bedding bands
    for (let b = 0; b < 9; b++) {
      const y = y0 + rand() * w;
      const h = 3 + rand() * 14;
      g.fillStyle = rand() < 0.5 ? "rgb(214 196 170 / 0.16)" : "rgb(250 244 232 / 0.28)";
      g.beginPath();
      g.moveTo(x0, y);
      for (let x = 0; x <= w; x += 16) g.lineTo(x0 + x, y + Math.sin((x + b * 37) * 0.02) * 3);
      g.lineTo(x0 + w, y + h);
      for (let x = w; x >= 0; x -= 16) g.lineTo(x0 + x, y + h + Math.sin((x + b * 53) * 0.025) * 2);
      g.fill();
    }
    // pits: short dark dashes running with the bedding
    for (let p = 0; p < 90; p++) {
      const x = x0 + rand() * w, y = y0 + rand() * w;
      const l = 2 + rand() * 9;
      g.fillStyle = `rgb(168 142 114 / ${0.2 + rand() * 0.3})`;
      g.fillRect(x, y, l, 1 + rand() * 1.6);
    }
    g.restore();
    // a soft joint between slabs
    g.strokeStyle = "rgb(190 168 140 / 0.45)";
    g.lineWidth = 1.5;
    g.strokeRect(x0 + 1, y0 + 1, w - 2, w - 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

const PLAZA = 140;
const plazaTex = travertine();
plazaTex.repeat.set(PLAZA / 10.5, PLAZA / 10.5);
const groundGeo = new THREE.PlaneGeometry(PLAZA, PLAZA);
groundGeo.rotateX(-Math.PI / 2);
const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ map: plazaTex }));
ground.receiveShadow = true;
scene.add(ground);

/* ---------- Light ---------- */

// Plum sky light fills the shade, so every shadow on the cream stone reads plum.
const hemi = new THREE.HemisphereLight("#9a6f93", "#6a4262", 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff3e2", 2.75);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 90 });
sun.shadow.bias = -0.0004;
sun.shadow.radius = 2;
sun.target.position.copy(LOOK);
scene.add(sun, sun.target);

/* ---------- The letters ---------- */

const WORD = "HOURS";
const SCALE = 5.2; // glyph cap height is 0.8 em, so letters stand about 4.2 units tall
const DEPTH = 0.85;
const TRACK = 0.55;
const letters = new THREE.Group();
scene.add(letters);

const stoneMat = new THREE.MeshLambertMaterial({ color: COLORS.vermilion });

function glyphShapes(cmds) {
  const path = new THREE.ShapePath();
  for (const c of cmds) {
    if (c[0] === "M") path.moveTo(c[1], c[2]);
    else if (c[0] === "L") path.lineTo(c[1], c[2]);
    else if (c[0] === "Q") path.quadraticCurveTo(c[1], c[2], c[3], c[4]);
    else if (c[0] === "C") path.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]);
  }
  return path.toShapes();
}

async function buildLetters() {
  const { glyphs } = await (await fetch("./glyphs.json")).json();
  const widths = [...WORD].map((ch) => glyphs[ch].adv * SCALE);
  const total = widths.reduce((a, b) => a + b, 0) + TRACK * (WORD.length - 1);
  let x = -total / 2;
  [...WORD].forEach((ch, i) => {
    const geo = new THREE.ExtrudeGeometry(glyphShapes(glyphs[ch].cmds), {
      depth: DEPTH / SCALE, curveSegments: 10,
      bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2,
    });
    geo.scale(SCALE, SCALE, SCALE);
    geo.translate(0, 0, -DEPTH / 2);
    const m = new THREE.Mesh(geo, stoneMat);
    m.position.x = x;
    m.castShadow = true;
    m.receiveShadow = true;
    letters.add(m);
    x += widths[i] + TRACK;
  });
}

/* ---------- People for scale ---------- */

const personGeo = new THREE.CapsuleGeometry(0.055, 0.24, 3, 8);
personGeo.translate(0, 0.18, 0);
const headGeo = new THREE.SphereGeometry(0.05, 10, 8);
const personMat = new THREE.MeshLambertMaterial({ color: "#5b3152" });
const people = [
  { x: -8.4, z: 2.6, vx: 0 },
  { x: -7.9, z: 2.75, vx: 0 },
  { x: 4.2, z: -3.6, vx: 0 },
  { x: -15, z: 4.4, vx: 0.42 }, // walks across the plaza
].map((p) => {
  const m = new THREE.Group();
  const body = new THREE.Mesh(personGeo, personMat);
  const head = new THREE.Mesh(headGeo, personMat);
  head.position.y = 0.42;
  body.castShadow = head.castShadow = true;
  m.add(body, head);
  m.position.set(p.x, 0, p.z);
  scene.add(m);
  return { ...p, m };
});

/* ---------- Sun: azimuth from behind the camera, elevation above the plaza ---------- */

const EL_MIN = 7, EL_MAX = 72, AZ_MAX = 80;
const sunState = { az: 0, el: EL_MAX - 4 }; // shown
const target = { az: 0, el: EL_MAX - 4 }; // dragged toward
let tween = null; // {from, to, t0, dur}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function goTo(az, el, dur = 2.6) {
  if (reduceMotion) dur = 0.01;
  tween = { from: { ...sunState }, to: { az, el }, t0: performance.now(), dur: dur * 1000 };
  target.az = az; target.el = el;
}

const sunDir = new THREE.Vector3();
function applySun() {
  const az = THREE.MathUtils.degToRad(sunState.az), el = THREE.MathUtils.degToRad(sunState.el);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  sun.position.copy(LOOK).addScaledVector(sunDir, 45);
  // The plaza always faces the sun, so the stone stays bright at any height and
  // only the shadows change. (Real stone dims at dusk; this plaza never does.)
  const nrm = groundGeo.attributes.normal;
  for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, sunDir.x, sunDir.y, sunDir.z);
  nrm.needsUpdate = true;

  // The dial: low sun is early or late, high sun is midday; the side tells morning from evening.
  const k = 1 - (sunState.el - EL_MIN) / (EL_MAX - EL_MIN); // 0 at the top, 1 at the horizon
  const evening = sunState.az >= 0;
  const minutes = Math.round((12 * 60 + (evening ? 1 : -1) * k * 6.2 * 60) / 5) * 5;
  let h = Math.floor(minutes / 60), mm = minutes % 60;
  const pm = h >= 12;
  h = h % 12 || 12;
  const t = `${h}:${String(mm).padStart(2, "0")}`;
  if (timeEl.textContent !== t) timeEl.textContent = t;
  const ap = pm ? "pm" : "am";
  if (ampmEl.textContent !== ap) ampmEl.textContent = ap;
  const alt = `Sun ${Math.round(sunState.el)}°`;
  if (altEl.textContent !== alt) altEl.textContent = alt;
}

/* ---------- Drag ---------- */

let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  tween = null;
  drag = { x: e.clientX, y: e.clientY, az: target.az, el: target.el };
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const s = 200 / Math.max(innerWidth, innerHeight);
  target.az = clamp(drag.az + (e.clientX - drag.x) * s * 0.9, -AZ_MAX, AZ_MAX);
  // Dragging down pulls the sun down, which stretches the shadows up the plaza.
  target.el = clamp(drag.el - (e.clientY - drag.y) * s * 0.55, EL_MIN, EL_MAX);
  syncButton();
});
const end = () => { drag = null; };
canvas.addEventListener("pointerup", end);
canvas.addEventListener("pointercancel", end);

addEventListener("keydown", (e) => {
  const step = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }[e.key];
  if (!step || e.target.closest("button")) return;
  e.preventDefault();
  tween = null;
  target.az = clamp(target.az + step[0], -AZ_MAX, AZ_MAX);
  target.el = clamp(target.el + step[1], EL_MIN, EL_MAX);
  syncButton();
});

function syncButton() { noonBtn.textContent = target.el > 45 ? "Dusk" : "Noon"; }
noonBtn.addEventListener("click", () => {
  if (target.el > 45) goTo(8, 17);
  else goTo(0, EL_MAX - 2);
  syncButton();
});

/* ---------- Frame ---------- */

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Keep the whole word and most of its shadow in view on narrow screens.
  const back = Math.max(1, 1.45 / camera.aspect);
  camera.position.set(0, 25 * back, 15 * back).add(new THREE.Vector3(0, 0, LOOK.z * (1 - back) * -0.15));
  camera.lookAt(LOOK.x, LOOK.y, LOOK.z + (back - 1) * 1.5);
  camera.updateProjectionMatrix();
  scene.fog.near = 34 * back;
  scene.fog.far = 70 * back;
}
addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (tween) {
    const t = clamp((now - tween.t0) / tween.dur, 0, 1);
    const e = ease(t);
    sunState.az = THREE.MathUtils.lerp(tween.from.az, tween.to.az, e);
    sunState.el = THREE.MathUtils.lerp(tween.from.el, tween.to.el, e);
    if (t >= 1) tween = null;
  } else {
    const k = 1 - Math.exp(-dt * (reduceMotion ? 60 : 9));
    sunState.az += (target.az - sunState.az) * k;
    sunState.el += (target.el - sunState.el) * k;
  }
  applySun();
  for (const p of people) {
    if (!p.vx || reduceMotion) continue;
    p.x += p.vx * dt;
    if (p.x > 15) p.x = -15;
    p.m.position.x = p.x;
    p.m.position.y = Math.abs(Math.sin(p.x * 9)) * 0.02;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

buildLetters().then(() => {
  applySun();
  requestAnimationFrame(frame);
  // Entrance: the sun starts high with stubby shadows, then sinks until the word appears.
  setTimeout(() => goTo(8, 17, 3.4), 500);
});
