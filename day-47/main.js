// Hillside Door: a round green door in a grassy knoll.
// Drag around the brass knob to turn it; past the latch the door swings
// outward on its hinge, the camera steps in, and the warm-lit menu inside
// fades up inside the doorway.
import * as THREE from "three";

const canvas = document.getElementById("scene");
const knobBtn = document.getElementById("knob");
const hint = document.getElementById("hint");
const menu = document.getElementById("menu");
const closeBtn = document.getElementById("close");

const COL = { moss: 0x4f6b2c, mossL: 0x6f8a3f, mossD: 0x2c3d17, butter: 0xf2d675, oak: 0x7a4e2a, oakD: 0x3b2414, door: 0x355226, brass: 0xd9ad3c };

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf6e7b0, 22, 60);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);

scene.add(new THREE.HemisphereLight(0xfff4d6, 0x4f6b2c, 1.5));
const sun = new THREE.DirectionalLight(0xfff0c4, 2.2);
sun.position.set(-6, 9, 7);
scene.add(sun);
const hearth = new THREE.PointLight(0xffc760, 0, 9, 1.6);
hearth.position.set(0, 1.3, 1.8);
scene.add(hearth);

const DOOR = { x: 0, y: 1.32, z: 1.1, r: 1.2 };

/* ---------- small helpers ---------- */
function rand(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const R = rand(47);
function noise3(x, y, z) {
  return Math.sin(x * 1.7 + Math.sin(z * 1.3)) * Math.cos(y * 1.9 + x * 0.6) * 0.5 + Math.sin(z * 2.3 + y) * 0.25;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ---------- ground and path ---------- */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshLambertMaterial({ color: COL.mossL }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const path = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshLambertMaterial({ color: 0xd8bf82 }));
path.rotation.x = -Math.PI / 2;
path.scale.set(1.25, 7, 1);
path.position.set(0, 0.01, 7.6);
scene.add(path);

/* ---------- the hill: a lumpy ellipsoid plus a bump around the door ---------- */
const HILL = { a: 9, b: 4.4, c: 4.2, x: 0, y: -0.6, z: -3.4 };
function lumpy(geo, amp, freq, cA, cB) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const cols = [];
  const ca = new THREE.Color(cA), cb = new THREE.Color(cB), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = noise3(x * freq, y * freq, z * freq);
    p.setXYZ(i, x + n.getX(i) * k * amp, y + n.getY(i) * k * amp, z + n.getZ(i) * k * amp);
    tmp.copy(ca).lerp(cb, 0.5 + 0.5 * noise3(x * 3.1, y * 2.7, z * 3.3));
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}
const hillMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const hill = new THREE.Mesh(lumpy(new THREE.SphereGeometry(1, 128, 64), 0.035, 3, COL.moss, COL.mossL), hillMat);
hill.scale.set(HILL.a, HILL.b, HILL.c);
hill.position.set(HILL.x, HILL.y, HILL.z);
scene.add(hill);
const bump = new THREE.Mesh(lumpy(new THREE.SphereGeometry(2.4, 64, 32), 0.1, 1.2, COL.moss, COL.mossL), hillMat);
bump.position.set(0, DOOR.y + 0.1, -1.45);
scene.add(bump);

// a point on the hill's front surface, with its outward normal
function onHill(x, y) {
  const u = (x - HILL.x) / HILL.a, v = (y - HILL.y) / HILL.b;
  const w = 1 - u * u - v * v;
  if (w <= 0) return null;
  const z = HILL.z + HILL.c * Math.sqrt(w);
  const n = new THREE.Vector3((x - HILL.x) / (HILL.a * HILL.a), (y - HILL.y) / (HILL.b * HILL.b), (z - HILL.z) / (HILL.c * HILL.c)).normalize();
  return { p: new THREE.Vector3(x, y, z), n };
}

/* ---------- interior glow seen through the doorway ---------- */
const roomTex = canvasTex(512, 512, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h * 0.46, 10, w / 2, h / 2, w / 2);
  gr.addColorStop(0, "#fff7dc");
  gr.addColorStop(0.55, "#f6dc86");
  gr.addColorStop(0.85, "#c98c3e");
  gr.addColorStop(1, "#6b4220");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const room = new THREE.Mesh(new THREE.CircleGeometry(DOOR.r, 64), new THREE.MeshBasicMaterial({ map: roomTex }));
room.position.set(DOOR.x, DOOR.y, DOOR.z - 0.08);
scene.add(room);

/* ---------- frame, step, door ---------- */
const oak = new THREE.MeshLambertMaterial({ color: COL.oak });
const ring0 = new THREE.Mesh(new THREE.TorusGeometry(DOOR.r + 0.14, 0.15, 18, 96), oak);
ring0.position.set(DOOR.x, DOOR.y, DOOR.z + 0.02);
scene.add(ring0);
const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.8), new THREE.MeshLambertMaterial({ color: COL.oakD }));
step.position.set(0, 0.08, DOOR.z + 0.3);
scene.add(step);

const doorTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = "#3c5c2b"; g.fillRect(0, 0, w, h);
  const pw = w / 7;
  for (let i = 0; i < 7; i++) {
    g.fillStyle = i % 2 ? "#40622e" : "#395727";
    g.fillRect(i * pw, 0, pw, h);
    g.fillStyle = "rgba(20, 32, 12, 0.55)";
    g.fillRect(i * pw - 2, 0, 4, h);
    g.strokeStyle = "rgba(255, 255, 255, 0.05)";
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      const x0 = i * pw + 8 + R() * (pw - 16);
      g.moveTo(x0, 0);
      g.bezierCurveTo(x0 + 6, h * 0.3, x0 - 6, h * 0.6, x0 + 3, h);
      g.stroke();
    }
  }
  const rim = g.createRadialGradient(w / 2, h / 2, w * 0.38, w / 2, h / 2, w / 2);
  rim.addColorStop(0, "rgba(0,0,0,0)"); rim.addColorStop(1, "rgba(12, 22, 6, 0.55)");
  g.fillStyle = rim; g.fillRect(0, 0, w, h);
});
const hinge = new THREE.Group();
hinge.position.set(DOOR.x - DOOR.r, DOOR.y, DOOR.z);
scene.add(hinge);
const doorMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(DOOR.r - 0.02, DOOR.r - 0.02, 0.12, 96),
  [new THREE.MeshLambertMaterial({ color: COL.oakD }), new THREE.MeshLambertMaterial({ map: doorTex }), new THREE.MeshLambertMaterial({ color: 0x2c4420 })]
);
doorMesh.rotation.x = Math.PI / 2;
doorMesh.position.x = DOOR.r;
hinge.add(doorMesh);
const brass = new THREE.MeshStandardMaterial({ color: COL.brass, metalness: 0.45, roughness: 0.35, emissive: 0x3a2a05 });
const knobG = new THREE.Group();
knobG.position.set(DOOR.r, 0, 0.07);
hinge.add(knobG);
const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 40), brass);
rose.rotation.x = Math.PI / 2;
knobG.add(rose);
const turn = new THREE.Group();
knobG.add(turn);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 16), brass);
ball.position.z = 0.12;
turn.add(ball);
const lever = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.05), brass);
lever.position.set(0, -0.12, 0.16);
turn.add(lever);
// hinge straps
for (const dy of [-0.55, 0.55]) {
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.09, 0.02), new THREE.MeshLambertMaterial({ color: 0x23180c }));
  strap.position.set(0.38, dy, 0.07);
  hinge.add(strap);
}

/* ---------- round windows either side ---------- */
for (const sx of [-1, 1]) {
  const s = onHill(3.3 * sx, 1.7);
  const g = new THREE.Group();
  g.position.copy(s.p).addScaledVector(s.n, 0.12);
  g.lookAt(s.p.clone().add(s.n));
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.5, 40), new THREE.MeshBasicMaterial({ color: 0xf4d982 }));
  g.add(glass);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 12, 48), oak);
  g.add(ring);
  for (const r of [0, Math.PI / 2]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.03), oak);
    bar.rotation.z = r;
    g.add(bar);
  }
  scene.add(g);
}

/* ---------- grass tufts and flowers ---------- */
const tuftGeo = new THREE.ConeGeometry(0.045, 0.34, 4);
tuftGeo.translate(0, 0.17, 0);
const TUFTS = 1100;
const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), TUFTS);
const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshLambertMaterial({ color: COL.butter, emissive: 0x403000 }), 120);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();
const greens = [0x3e5a20, 0x5d7c31, 0x7c9a45, 0x4a6a26].map((c) => new THREE.Color(c));
let ti = 0, fi = 0;
for (let tries = 0; tries < 20000 && ti < TUFTS; tries++) {
  const x = (R() * 2 - 1) * 8.6, y = R() * 4.2 - 0.3;
  const s = onHill(x, y);
  if (!s || s.p.y < 0.02) continue;
  if (Math.hypot(x - DOOR.x, y - DOOR.y) < 1.75) continue;
  if (Math.hypot(Math.abs(x) - 3.3, y - 1.7) < 0.75) continue;
  const tilt = new THREE.Vector3().copy(s.n).lerp(up, 0.5).add(new THREE.Vector3(R() - 0.5, 0, R() - 0.5).multiplyScalar(0.5)).normalize();
  q.setFromUnitVectors(up, tilt);
  const h = 0.4 + R() * 0.55;
  sc.set(1, h, 1);
  m4.compose(s.p, q, sc);
  if (R() < 0.07 && fi < 120) {
    m4.compose(s.p.clone().addScaledVector(s.n, 0.08), q, new THREE.Vector3(1, 1, 1));
    flowers.setMatrixAt(fi++, m4);
  } else {
    tufts.setMatrixAt(ti, m4);
    tufts.setColorAt(ti, greens[Math.floor(R() * greens.length)]);
    ti++;
  }
}
// a few tufts along the ground and the path edges
for (let i = 0; ti < TUFTS && i < 2000; i++) {
  const x = (R() * 2 - 1) * 14, z = HILL.z + 3 + R() * 12;
  if (Math.abs(x) < 1.6 && z > DOOR.z) continue;
  m4.compose(new THREE.Vector3(x, 0, z), q.identity(), sc.set(1, 0.5 + R() * 0.6, 1));
  tufts.setMatrixAt(ti, m4);
  tufts.setColorAt(ti, greens[Math.floor(R() * greens.length)]);
  ti++;
}
tufts.count = ti;
flowers.count = fi;
scene.add(tufts, flowers);

/* ---------- camera framing ---------- */
const far = new THREE.Vector3(), nearP = new THREE.Vector3();
const lookFar = new THREE.Vector3(0, 1.6, 0), lookNear = new THREE.Vector3(DOOR.x, DOOR.y, DOOR.z);
function frameCamera() {
  const w = innerWidth, h = innerHeight, asp = w / h;
  renderer.setSize(w, h, false);
  camera.aspect = asp;
  camera.updateProjectionMatrix();
  const span = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dFar = Math.max(11.5, 15 / (span * asp) * 0.82);
  far.set(0, 2.6, dFar);
  const fill = asp >= 1 ? 0.84 * span : 0.92 * span * asp;
  nearP.set(DOOR.x, DOOR.y, DOOR.z + (2 * DOOR.r) / fill);
}
frameCamera();
addEventListener("resize", frameCamera);

/* ---------- interaction ---------- */
let ka = 0, kaTarget = 0;   // knob angle (radians)
let o = 0, oFrom = 0, oTo = 0, oT0 = 0, oDur = 1;
let dragging = false, startAng = 0, ka0 = 0, moved = 0, latched = false, auto = null;
const LATCH = 1.35;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const proj = new THREE.Vector3();
function toScreen(v) {
  proj.copy(v).project(camera);
  return [(proj.x * 0.5 + 0.5) * innerWidth, (-proj.y * 0.5 + 0.5) * innerHeight];
}
const knobWorld = new THREE.Vector3();

function openDoor(open) {
  oFrom = o; oTo = open ? 1 : 0; oT0 = performance.now(); oDur = open ? 2400 : 1600;
  document.body.classList.toggle("open", open);
  menu.setAttribute("aria-hidden", String(!open));
  closeBtn.tabIndex = open ? 0 : -1;
  if (open) setTimeout(() => closeBtn.focus({ preventScroll: true }), 900);
  else { latched = false; document.body.classList.remove("turned"); setTimeout(() => knobBtn.focus({ preventScroll: true }), 300); }
}
function latch() {
  if (latched) return;
  latched = true;
  document.body.classList.add("turned");
  dragging = false;
  knobBtn.classList.remove("drag");
  kaTarget = 0;
  openDoor(true);
}
function angleAt(e) {
  const r = knobBtn.getBoundingClientRect();
  return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
}
knobBtn.addEventListener("pointerdown", (e) => {
  if (latched || auto) return;
  dragging = true; moved = 0;
  knobBtn.setPointerCapture(e.pointerId);
  knobBtn.classList.add("drag");
  startAng = angleAt(e); ka0 = ka;
});
knobBtn.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  let d = angleAt(e) - startAng;
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  moved = Math.max(moved, Math.abs(d));
  kaTarget = clamp(ka0 + Math.abs(d), 0, LATCH + 0.1);
  if (kaTarget >= LATCH) latch();
});
const autoTurn = () => {
  if (latched || auto) return;
  const t0 = performance.now();
  document.body.classList.add("turned");
  auto = () => {
    const k = clamp((performance.now() - t0) / 650, 0, 1);
    kaTarget = ease(k) * (LATCH + 0.05);
    if (k >= 1) { auto = null; latch(); }
  };
};
knobBtn.addEventListener("pointerup", () => {
  if (!dragging) return;
  dragging = false;
  knobBtn.classList.remove("drag");
  if (moved < 0.15) autoTurn();
  else kaTarget = 0;
});
knobBtn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); autoTurn(); } });
closeBtn.addEventListener("click", () => openDoor(false));
addEventListener("keydown", (e) => { if (e.key === "Escape" && oTo === 1) openDoor(false); });

/* ---------- loop ---------- */
const camLook = new THREE.Vector3();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (auto) auto();
  ka += (kaTarget - ka) * (1 - Math.exp(-dt * (dragging || auto ? 30 : 9)));
  turn.rotation.z = -ka;

  const k = clamp((now - oT0) / oDur, 0, 1);
  o = oFrom + (oTo - oFrom) * ease(k);
  // the door lets go of the latch with a little jolt, then swings
  const swing = oTo ? ease(clamp(o / 0.7, 0, 1)) : ease(clamp(o, 0, 1));
  hinge.rotation.y = -swing * 1.9;
  hearth.intensity = swing * 7;
  const c = oTo ? ease(clamp((o - 0.2) / 0.8, 0, 1)) : ease(clamp(o, 0, 1));
  camera.position.lerpVectors(far, nearP, c);
  camLook.lerpVectors(lookFar, lookNear, c);
  camera.lookAt(camLook);

  renderer.render(scene, camera);

  // overlays follow the 3D scene
  ball.getWorldPosition(knobWorld);
  const [kx, ky] = toScreen(knobWorld);
  knobBtn.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
  const [hx, hy] = toScreen(new THREE.Vector3(DOOR.x, 0.02, DOOR.z + 0.7));
  hint.style.transform = `translate(calc(${hx.toFixed(1)}px - 50%), ${(hy + 14).toFixed(1)}px)`;
  const [cx, cy] = toScreen(lookNear);
  const [ex] = toScreen(new THREE.Vector3(DOOR.x + DOOR.r, DOOR.y, DOOR.z));
  const d = Math.max(40, (ex - cx) * 2);
  menu.style.width = menu.style.height = `${d.toFixed(1)}px`;
  menu.style.transform = `translate(${(cx - d / 2).toFixed(1)}px, ${(cy - d / 2).toFixed(1)}px)`;
  const mo = oTo ? clamp((o - 0.72) / 0.28, 0, 1) : clamp((o - 0.6) / 0.4, 0, 1);
  menu.style.opacity = mo.toFixed(3);
  menu.style.fontSize = "";
  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => requestAnimationFrame(frame));
