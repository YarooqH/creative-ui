// Marble Run Loader: a plywood marble run as a progress loader. Every task
// that finishes drops one marble into the hopper. Marbles roll down the
// ramps (a = 5/7 g sin θ for a rolling ball), fly off each end, bounce off
// the side rails, land on the next ramp, and queue in the tray at the
// bottom, so the tray fills as the work gets done.

import * as THREE from "three";

const canvas = document.getElementById("run");
const stage = document.getElementById("stage");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);

scene.add(new THREE.HemisphereLight(0xfff4e0, 0x203a60, 1.25));
const sun = new THREE.DirectionalLight(0xfff1d8, 2.6);
sun.position.set(-4, 7, 16);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 10, bottom: -10, near: 1, far: 40 });
sun.shadow.bias = -0.0006;
sun.shadow.radius = 4;
scene.add(sun);

/* ---------- plywood textures ---------- */
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function faceTexture(seed, w = 1024, h = 1024) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"), r = rng(seed);
  x.fillStyle = "#ecd6aa"; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    const y0 = r() * h, amp = 4 + r() * 18, f = 0.002 + r() * 0.006, ph = r() * 6;
    x.strokeStyle = `rgba(${170 + r() * 30}, ${125 + r() * 25}, ${70 + r() * 20}, ${0.05 + r() * 0.12})`;
    x.lineWidth = 0.6 + r() * 2.2;
    x.beginPath();
    for (let xx = 0; xx <= w; xx += 8) { const yy = y0 + Math.sin(xx * f + ph) * amp + Math.sin(xx * f * 3.1) * amp * 0.2; xx ? x.lineTo(xx, yy) : x.moveTo(xx, yy); }
    x.stroke();
  }
  for (let k = 0; k < 3; k++) {
    const cx = r() * w, cy = r() * h;
    for (let i = 0; i < 7; i++) { x.strokeStyle = `rgba(150, 100, 55, ${0.16 - i * 0.02})`; x.lineWidth = 1.5; x.beginPath(); x.ellipse(cx, cy, 6 + i * 6, 3 + i * 2.6, 0, 0, 7); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function edgeTexture(layers = 7) {
  const c = document.createElement("canvas"); c.width = 16; c.height = 128;
  const x = c.getContext("2d");
  for (let i = 0; i < layers; i++) { x.fillStyle = i % 2 ? "#c9a66c" : "#efd9ae"; x.fillRect(0, (i * 128) / layers, 16, 128 / layers + 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const faceMat = new THREE.MeshStandardMaterial({ map: faceTexture(11), roughness: 0.72 });
const rampFace = faceTexture(29, 1024, 256);
const edgeMatH = new THREE.MeshStandardMaterial({ map: edgeTexture(), roughness: 0.8 });
const edgeTexV = edgeTexture(); edgeTexV.rotation = Math.PI / 2; edgeTexV.center.set(0.5, 0.5);
const edgeMatV = new THREE.MeshStandardMaterial({ map: edgeTexV, roughness: 0.8 });
const darkWood = new THREE.MeshStandardMaterial({ color: 0xb98d52, roughness: 0.7 });

// a box with ply on its faces and striped ply on its edges
function plyBox(w, h, d, face = faceMat) {
  // order: +x, -x, +y, -y, +z, -z
  const top = new THREE.MeshStandardMaterial({ map: rampFace, roughness: 0.7 });
  const mats = [edgeMatH, edgeMatH, h < d ? top : edgeMatV, h < d ? top : edgeMatV, face, face];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/* ---------- the board ---------- */
const BW = 10, BH = 14.4, BT = 0.36;
const board = plyBox(BW, BH, BT); board.position.z = -BT / 2; scene.add(board);
// side rails
for (const s of [-1, 1]) { const rail = plyBox(0.28, BH, 1.0); rail.position.set(s * (BW / 2 - 0.14), 0, 0.5); scene.add(rail); }
const R = 0.3, DEPTH = 0.92, G = 24, WALL = BW / 2 - 0.28 - R;

// ramps: top surface from (x0, y0) to (x1, y1); the lower end is where the marble leaves
const RAMPS = [
  [-4.72, 5.7, 3.7, 4.75],
  [4.72, 3.45, -3.7, 2.5],
  [-4.72, 1.2, 3.7, 0.25],
  [4.72, -1.05, -3.7, -2.0],
  [-4.72, -3.3, 4.72, -4.05], // the tray
].map(([x0, y0, x1, y1], i) => {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
  return { i, x0, y0, x1, y1, L, ux: dx / L, uy: dy / L, ang: Math.atan2(dy, dx), tray: i === 4 };
});
const surfY = (r, x) => r.y0 + ((x - r.x0) / (r.x1 - r.x0)) * (r.y1 - r.y0);

for (const r of RAMPS) {
  const g = new THREE.Group();
  const T = 0.16;
  const plank = plyBox(r.L, T, DEPTH);
  plank.position.set(0, -T / 2, DEPTH / 2);
  g.add(plank);
  const lip = plyBox(r.L, 0.24, 0.08);
  lip.position.set(0, -0.04, DEPTH - 0.04);
  g.add(lip);
  if (r.tray) {
    const stop = plyBox(0.14, 0.7, DEPTH);
    stop.position.set(r.L / 2 - 0.07, 0.3, DEPTH / 2);
    g.add(stop);
    const front = new THREE.Mesh(new THREE.BoxGeometry(r.L - 0.2, 0.62, 0.03), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.9, thickness: 0.1, transparent: true, opacity: 0.35 }));
    front.position.set(0, 0.3, DEPTH + 0.02);
    g.add(front);
  }
  g.position.set((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, 0);
  g.rotation.z = r.ang > Math.PI / 2 || r.ang < -Math.PI / 2 ? r.ang + Math.PI : r.ang;
  scene.add(g);
  // pegs under each end
  for (const f of [0.08, 0.92]) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 16), darkWood);
    peg.rotation.x = Math.PI / 2;
    peg.position.set(r.x0 + (r.x1 - r.x0) * f, r.y0 + (r.y1 - r.y0) * f - 0.26, 0.2);
    peg.castShadow = true;
    scene.add(peg);
  }
}
// hopper at the top left
{
  const hop = new THREE.Group();
  const back = plyBox(1.3, 0.14, DEPTH); back.position.set(0, -0.5, DEPTH / 2); back.rotation.z = -0.5; hop.add(back);
  const lip = plyBox(0.14, 0.9, DEPTH); lip.position.set(0.62, 0, DEPTH / 2); hop.add(lip);
  hop.position.set(-3.95, 6.6, 0);
  scene.add(hop);
}

/* ---------- marbles ---------- */
const COLORS = [0xe5402f, 0xf5c518, 0x3b7bf0];
const marbleGeo = new THREE.SphereGeometry(R, 40, 28);
const marbleMats = COLORS.map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.2 }));
const swirlMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.55 });
const marbles = [];
let trayCount = 0;

function spawn(i) {
  const m = new THREE.Group();
  const ball = new THREE.Mesh(marbleGeo, marbleMats[i % 3]);
  ball.castShadow = true;
  m.add(ball);
  const band = new THREE.Mesh(new THREE.TorusGeometry(R * 0.72, R * 0.08, 8, 40), swirlMat);
  band.rotation.y = 0.6; m.add(band);
  m.position.set(-4.45, 7.6, DEPTH / 2);
  scene.add(m);
  marbles.push({ m, mode: "fly", x: -4.45, y: 7.6, vx: 0.4, vy: 0, ramp: null, s: 0, v: 0, spin: 0, slot: -1, scale: 1 });
}

function step(b, dt) {
  if (b.mode === "fly") {
    const py = b.y;
    b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x > WALL) { b.x = WALL; b.vx = -Math.abs(b.vx) * 0.35; }
    if (b.x < -WALL) { b.x = -WALL; b.vx = Math.abs(b.vx) * 0.35; }
    for (const r of RAMPS) {
      const lo = Math.min(r.x0, r.x1), hi = Math.max(r.x0, r.x1);
      if (b.x < lo || b.x > hi) continue;
      const sy = surfY(r, b.x) + R;
      if (py >= sy - 0.02 && b.y < sy) {
        b.mode = "roll"; b.ramp = r;
        b.s = (b.x - r.x0) / r.ux;
        b.v = Math.max(0.2, (b.vx * r.ux + b.vy * r.uy) * 0.7);
        if (r.tray) b.slot = trayCount++;
        break;
      }
    }
    b.spin += b.vx * dt / R;
  } else {
    const r = b.ramp;
    const a = (5 / 7) * G * -r.uy;
    b.v += a * dt - b.v * 0.15 * dt;
    b.s += b.v * dt;
    if (r.tray) {
      const limit = r.L - 0.14 - R - b.slot * 2 * R * 1.01;
      if (b.s > limit) { b.s = limit; b.v = b.v > 0.4 ? -b.v * 0.3 : 0; }
    } else if (b.s > r.L) {
      b.mode = "fly"; b.vx = b.v * r.ux; b.vy = b.v * r.uy;
      b.x = r.x0 + r.ux * r.L; b.y = r.y0 + r.uy * r.L + R;
    }
    if (b.mode === "roll") { b.x = r.x0 + r.ux * b.s; b.y = r.y0 + r.uy * b.s + R; }
    b.spin += b.v * r.ux * dt / R;
  }
  b.m.position.set(b.x, b.y, DEPTH / 2);
  b.m.rotation.z = -b.spin;
}

/* ---------- tasks ---------- */
const NAMES = ["Collect layers", "Flatten masks", "Render frames", "Encode video", "Compress images", "Bundle fonts", "Write captions", "Make thumbnails", "Check links", "Zip assets", "Sign package", "Upload"];
const list = document.getElementById("tasks");
const doneEl = document.getElementById("done");
const h1 = document.querySelector(".panel h1");
document.getElementById("total").textContent = NAMES.length;
const items = NAMES.map((n) => {
  const li = document.createElement("li");
  li.innerHTML = `<span class="dot"></span><span>${n}</span><span class="pct"></span>`;
  list.appendChild(li);
  return li;
});
const DUR = NAMES.map((_, i) => 0.9 + ((i * 7919) % 13) / 9);
let cur = 0, prog = 0, clearing = 0;

function setTask() {
  items.forEach((li, i) => {
    li.classList.toggle("done", i < cur);
    li.classList.toggle("now", i === cur);
    const dot = li.querySelector(".dot");
    dot.style.background = i < cur ? `#${COLORS[i % 3].toString(16).padStart(6, "0")}` : "transparent";
    li.querySelector(".pct").textContent = i < cur ? "done" : i === cur ? `${Math.floor(prog * 100)}%` : "";
  });
  doneEl.textContent = cur;
  h1.textContent = cur >= NAMES.length ? "Export ready" : "Packing your export";
}
setTask();

document.getElementById("again").addEventListener("click", () => { clearing = 1; });

/* ---------- camera fit + hover ---------- */
let pw = 0, ph = 0, hx = 0, hy = 0, tx = 0, ty = 0;
function fit() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (w === pw && h === ph) return;
  pw = w; ph = h;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
stage.addEventListener("pointermove", (e) => {
  const r = stage.getBoundingClientRect();
  tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
});
stage.addEventListener("pointerleave", () => { tx = ty = 0; });

let prev = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - prev) / 1000);
  prev = now;
  fit();

  // tasks run one after another; each one done drops a marble
  if (!clearing && cur < NAMES.length) {
    prog += (dt * (window.__taskSpeed || 1)) / DUR[cur];
    if (prog >= 1) { spawn(cur); cur++; prog = 0; }
    setTask();
  }
  // restart: the marbles shrink away, then the list resets
  if (clearing) {
    clearing = Math.max(0, clearing - dt * 1.6);
    for (const b of marbles) b.m.scale.setScalar(Math.max(0.001, clearing));
    if (clearing === 0) {
      for (const b of marbles) scene.remove(b.m);
      marbles.length = 0; trayCount = 0; cur = 0; prog = 0; setTask();
    }
  }
  const sub = 4;
  for (const b of marbles) for (let k = 0; k < sub; k++) step(b, dt / sub);

  // camera: fit the board, lean a little toward the pointer
  hx += (tx - hx) * 0.06; hy += (ty - hy) * 0.06;
  const vfov = (camera.fov * Math.PI) / 180;
  const needH = 16.2, needW = 11.4;
  const dist = Math.max(needH / 2 / Math.tan(vfov / 2), needW / 2 / (Math.tan(vfov / 2) * camera.aspect));
  camera.position.set(2.0 + hx * 2.2, 1.2 - hy * 1.5, dist + 1);
  camera.lookAt(0.2, 0.1, 0.3);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
