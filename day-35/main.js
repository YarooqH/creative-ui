// Day 35 · Wandering Doors
// A plain in sage fog, scattered with coral doorframes. A winding path runs
// through one door after another; the cursor's height sets your pace and its
// side-to-side position steers you off the path. The opening of every door on
// the path shows the sky beyond it, and stepping through swaps the whole sky,
// fog and light for that one. Doors left behind are carried ahead again, so the
// walk never ends.

import * as THREE from "three";

const canvas = document.getElementById("plain");
const walkBtn = document.getElementById("walk");
const countEl = document.getElementById("n");
const dreamEl = document.getElementById("dream");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Skies: each a top, a horizon, a ground tint, sun and stars ---------- */

const SKIES = [
  { top: "#8fb1a0", hor: "#e3ebdc", ground: "#aebfa6", sun: "#fff6e0", sunY: 0.32, stars: 0, dark: false }, // sage morning
  { top: "#2e6668", hor: "#f3a58c", ground: "#93a58e", sun: "#ffd2b8", sunY: 0.03, stars: 0, dark: false }, // coral evening
  { top: "#061f24", hor: "#1f4d4f", ground: "#2f4c46", sun: "#dfeee6", sunY: 0.45, stars: 1, dark: true }, // deep teal night
  { top: "#5f9a96", hor: "#eef3e6", ground: "#b8c7ae", sun: "#ffffff", sunY: 0.7, stars: 0, dark: false }, // white noon
  { top: "#b86d5c", hor: "#f4d6c4", ground: "#a7b39b", sun: "#fff0e4", sunY: 0.12, stars: 0, dark: false }, // coral haze
  { top: "#0f3b40", hor: "#6f9c8f", ground: "#5d7a68", sun: "#e8735a", sunY: 0.06, stars: 0.4, dark: true }, // teal dusk
];
const DREAMS = [
  "A hallway that keeps its own weather.",
  "Your old kitchen, set out under the sky.",
  "A station with no trains, only tide.",
  "The sea, stood on its end like a wall.",
  "A staircase down into the morning.",
  "A garden that is always about to rain.",
  "A classroom where every window faces north.",
  "The house you grew up in, one room wide.",
];

/* ---------- Renderer, camera, sky dome ---------- */

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
scene.fog = new THREE.Fog(new THREE.Color(SKIES[0].hor), 8, 70);

const skyU = {
  uTop: { value: new THREE.Color(SKIES[0].top) },
  uHor: { value: new THREE.Color(SKIES[0].hor) },
  uSun: { value: new THREE.Color(SKIES[0].sun) },
  uSunY: { value: SKIES[0].sunY },
  uStars: { value: 0 },
};
const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop, uHor, uSun; uniform float uSunY, uStars;
  varying vec3 vDir;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);
    vec3 col = mix(uHor, uTop, pow(h, 0.55));
    vec3 sunDir = normalize(vec3(0.35, uSunY, -1.0));
    float s = max(dot(d, sunDir), 0.0);
    col += uSun * (pow(s, 900.0) * 1.2 + pow(s, 12.0) * 0.22);
    vec3 cell = floor(d * 260.0);
    float st = step(0.9965, hash(cell)) * smoothstep(0.05, 0.35, h);
    col += st * uStars * 0.85;
    gl_FragColor = vec4(col, 1.0);
  }`;
const SKY_VERT = /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false }));
scene.add(sky);

const hemi = new THREE.HemisphereLight("#ffffff", "#7d8f76", 1.4);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight("#fff4e0", 1.3);
sunLight.position.set(6, 10, -12);
scene.add(sunLight);

/* ---------- Ground: soft swells in sage ---------- */

const groundGeo = new THREE.PlaneGeometry(400, 4000, 80, 800);
groundGeo.rotateX(-Math.PI / 2);
groundGeo.translate(0, 0, -1900);
const swell = (x, z) => Math.sin(x * 0.11) * 0.35 + Math.sin(z * 0.07 + x * 0.05) * 0.45 + Math.sin(x * 0.31 + z * 0.23) * 0.08;
{
  const p = groundGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, swell(p.getX(i), p.getZ(i)) - 0.4);
  groundGeo.computeVertexNormals();
}
const groundMat = new THREE.MeshLambertMaterial({ color: SKIES[0].ground });
const ground = new THREE.Mesh(groundGeo, groundMat);
scene.add(ground);
const heightAt = (x, z) => swell(x, z) - 0.4;

/* ---------- The path and its doors ---------- */

const pathX = (z) => Math.sin(z * 0.045) * 5 + Math.sin(z * 0.012 + 1) * 9;
const SPACING = 13, MAIN = 9, DECOYS = 34;
const coral = new THREE.MeshLambertMaterial({ color: "#e8735a" });
const coralDeep = new THREE.MeshLambertMaterial({ color: "#c85a44" });
const postGeo = new THREE.BoxGeometry(0.16, 2.7, 0.22);
const lintelGeo = new THREE.BoxGeometry(1.82, 0.2, 0.24);
const leafGeo = new THREE.BoxGeometry(0.74, 2.5, 0.05);
leafGeo.translate(0.37, 1.25, 0);
const portalGeo = new THREE.PlaneGeometry(1.5, 2.5);
portalGeo.translate(0, 1.25, 0);
const PORTAL_FRAG = /* glsl */ `
  uniform vec3 uTop, uHor; uniform float uOpen;
  varying vec2 vUv;
  void main() {
    vec3 col = mix(uHor, uTop, pow(vUv.y, 0.8));
    gl_FragColor = vec4(col, uOpen);
  }`;
const PORTAL_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

function makeDoor(main) {
  const g = new THREE.Group();
  const l = new THREE.Mesh(postGeo, coral); l.position.set(-0.83, 1.35, 0);
  const r = new THREE.Mesh(postGeo, coral); r.position.set(0.83, 1.35, 0);
  const t = new THREE.Mesh(lintelGeo, coral); t.position.set(0, 2.7, 0);
  g.add(l, r, t);
  if (main) {
    const u = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uOpen: { value: 1 } };
    const portal = new THREE.Mesh(portalGeo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: PORTAL_VERT, fragmentShader: PORTAL_FRAG, transparent: true, depthWrite: false, fog: false }));
    g.add(portal);
    g.userData.portal = u;
  } else if (Math.random() < 0.45) {
    const leaf = new THREE.Mesh(leafGeo, coralDeep);
    leaf.position.set(-0.75, 0.04, 0);
    leaf.rotation.y = -0.4 - Math.random() * 1.3;
    g.add(leaf);
  }
  scene.add(g);
  return g;
}

let seed = 35;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const mains = [], decoys = [];
let nextMain = 0; // how many main doors have been placed in total
function placeMain(door) {
  const k = nextMain++;
  const z = -10 - k * SPACING;
  const x = pathX(z);
  door.position.set(x, heightAt(x, z), z);
  door.rotation.y = -Math.atan((pathX(z - 0.5) - pathX(z + 0.5)));
  door.userData.z = z;
  door.userData.sky = (k + 1) % SKIES.length;
  door.userData.passed = false;
  const s = SKIES[door.userData.sky];
  door.userData.portal.uTop.value.set(s.top);
  door.userData.portal.uHor.value.set(s.hor);
}
function placeDecoy(door, zBase) {
  const z = zBase - rand() * 26;
  let off = (rand() < 0.5 ? -1 : 1) * (5 + rand() * 26);
  const x = pathX(z) + off;
  door.position.set(x, heightAt(x, z), z);
  door.rotation.y = (rand() - 0.5) * 2.4;
  const s = 0.85 + rand() * 0.5;
  door.scale.setScalar(s);
}
for (let i = 0; i < MAIN; i++) { const d = makeDoor(true); placeMain(d); mains.push(d); }
for (let i = 0; i < DECOYS; i++) { const d = makeDoor(false); placeDecoy(d, -i * (MAIN * SPACING / DECOYS) + 6); decoys.push(d); }

/* ---------- Walking ---------- */

const me = { z: 2, steer: 0, speed: 0, pace: 0, phase: 0 };
const input = { x: 0.5, y: 0.6, used: false, walk: false };
addEventListener("pointermove", (e) => { input.x = e.clientX / innerWidth; input.y = e.clientY / innerHeight; input.used = true; });
canvas.addEventListener("pointerdown", (e) => { input.x = e.clientX / innerWidth; input.y = Math.min(input.y, 0.3); input.used = true; });
const keys = new Set();
addEventListener("keydown", (e) => { if (e.key.startsWith("Arrow")) { keys.add(e.key); e.preventDefault(); } });
addEventListener("keyup", (e) => keys.delete(e.key));
walkBtn.addEventListener("click", () => { input.walk = !input.walk; walkBtn.textContent = input.walk ? "Stop" : "Walk"; });

/* ---------- Sky changes ---------- */

let skyNow = 0, passedCount = 0, fade = null, dreamTimer = 0;
const from = {}, to = {};
const cA = new THREE.Color(), cB = new THREE.Color();
function enter(k) {
  const a = SKIES[skyNow], b = SKIES[k];
  fade = { a, b, t: 0 };
  skyNow = k;
  passedCount++;
  countEl.textContent = passedCount;
  dreamEl.textContent = DREAMS[(passedCount - 1) % DREAMS.length];
  dreamEl.classList.add("on");
  dreamTimer = 3.2;
}
function blendSky(k) {
  const { a, b } = fade;
  const mix = (key, target) => target.copy(cA.set(a[key])).lerp(cB.set(b[key]), k);
  mix("top", skyU.uTop.value);
  mix("hor", skyU.uHor.value);
  mix("sun", skyU.uSun.value);
  skyU.uSunY.value = a.sunY + (b.sunY - a.sunY) * k;
  skyU.uStars.value = a.stars + (b.stars - a.stars) * k;
  scene.fog.color.copy(skyU.uHor.value);
  mix("ground", groundMat.color);
  hemi.intensity = 1.4 - 0.7 * ((a.dark ? 1 : 0) + ((b.dark ? 1 : 0) - (a.dark ? 1 : 0)) * k);
}

/* ---------- Frame ---------- */

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 72 : 58;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Pace from the cursor's height (or the Walk button, or the up arrow); steer from its side.
  let pace = input.used ? Math.min(1, Math.max(0, (0.78 - input.y) / 0.5)) : 0;
  if (input.walk || keys.has("ArrowUp")) pace = 1;
  let steerGoal = input.used ? (input.x - 0.5) * 8 : 0;
  if (keys.has("ArrowLeft")) steerGoal = me.steer - 3;
  if (keys.has("ArrowRight")) steerGoal = me.steer + 3;
  me.speed += (pace * 4.2 - me.speed) * (1 - Math.exp(-dt * 2.5));
  me.steer += (Math.max(-6, Math.min(6, steerGoal)) - me.steer) * (1 - Math.exp(-dt * 2));
  const prevZ = me.z;
  me.z -= me.speed * dt;
  me.phase += me.speed * dt * 1.9;

  const x = pathX(me.z) + me.steer;
  const y = heightAt(x, me.z) + 1.62 + (reduceMotion ? 0 : Math.sin(me.phase) * 0.035);
  camera.position.set(x, y, me.z);
  const ahead = me.z - 7;
  camera.lookAt(pathX(ahead) + me.steer * 1.15, heightAt(pathX(ahead), ahead) + 1.45, ahead);

  // Doors: step through one on the path and its sky becomes yours.
  for (const d of mains) {
    const dz = d.userData.z;
    if (!d.userData.passed && prevZ > dz && me.z <= dz) {
      d.userData.passed = true;
      if (Math.abs(x - d.position.x) < 0.78) enter(d.userData.sky);
    }
    // The portal thins as you come close, so you see through to the frame's far side.
    const dist = Math.abs(me.z - dz);
    d.userData.portal.uOpen.value = d.userData.passed ? 0 : Math.min(1, Math.max(0, (dist - 0.6) / 4)) * 0.92;
    if (dz > me.z + 12) placeMain(d);
  }
  for (const d of decoys) if (d.position.z > me.z + 14) placeDecoy(d, me.z - 90);
  // Sun light follows, so the doors always have a lit side.
  sunLight.position.set(x + 6, 10, me.z - 12);
  sunLight.target.position.set(x, 0, me.z - 20);
  sunLight.target.updateMatrixWorld();

  if (fade) {
    fade.t = Math.min(1, fade.t + dt / (reduceMotion ? 0.01 : 2.2));
    const k = fade.t * fade.t * (3 - 2 * fade.t);
    blendSky(k);
    document.body.classList.toggle("dark", k > 0.45 ? fade.b.dark : fade.a.dark);
    if (fade.t >= 1) fade = null;
  }
  if (dreamTimer > 0) { dreamTimer -= dt; if (dreamTimer <= 0) dreamEl.classList.remove("on"); }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
