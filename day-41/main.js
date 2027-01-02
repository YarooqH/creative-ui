// Pull-Chain Dark Mode: a pendant desk lamp drawn with Three.js in screen-pixel
// units over a settings page. The page exists twice, dark and light; the light
// copy is masked to the lamp's pool, so the cone shows the light theme
// underneath. Tugging the chain swings the lamp and floods the page with it.

import * as THREE from "three";

const root = document.documentElement;
const tpl = document.getElementById("ui");
const darkL = document.getElementById("dark");
const lightL = document.getElementById("light");
darkL.append(tpl.content.cloneNode(true));
lightL.append(tpl.content.cloneNode(true));
// the light copy is decoration: keep it out of the tab order
lightL.querySelectorAll("button").forEach((b) => (b.tabIndex = -1));
darkL.querySelectorAll(".switch").forEach((sw) => {
  sw.addEventListener("click", () => {
    const on = !sw.classList.contains("on");
    for (const s of document.querySelectorAll(`.switch[data-k="${sw.dataset.k}"]`)) {
      s.classList.toggle("on", on);
      s.setAttribute("aria-pressed", on);
    }
  });
});

/* ---------- three ---------- */

const canvas = document.getElementById("lamp");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
// pixel units: x right, y down is handled by negating y everywhere
const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -1000, 1000);
camera.position.z = 500;

scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const key = new THREE.DirectionalLight(0xfff1dc, 1.6);
key.position.set(-300, 400, 600);
scene.add(key);

const TEAL = 0x167d78, WARM = 0xffc874;
const lamp = new THREE.Group();          // pivot at the ceiling
scene.add(lamp);

const cordLen = { v: 200 };
const cord = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1, 8), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 }));
lamp.add(cord);

const head = new THREE.Group();
lamp.add(head);
// shade profile (radius, height), lathed; open at the bottom
const prof = [[8, 0], [12, -6], [22, -14], [44, -36], [66, -62], [72, -70]].map(([r, y]) => new THREE.Vector2(r, y));
const shadeGeo = new THREE.LatheGeometry(prof, 64);
const outer = new THREE.Mesh(shadeGeo, new THREE.MeshStandardMaterial({ color: TEAL, roughness: 0.38, metalness: 0.35, side: THREE.BackSide }));
const innerMat = new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: WARM, emissiveIntensity: 0.6, roughness: 0.8, side: THREE.FrontSide });
const inner = new THREE.Mesh(shadeGeo, innerMat);
const capMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, metalness: 0.6, roughness: 0.35 });
const cap = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 12, 24), capMat);
cap.position.y = 2;
const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6e2, emissive: WARM, emissiveIntensity: 1.2 });
const bulb = new THREE.Mesh(new THREE.SphereGeometry(16, 32, 16), bulbMat);
bulb.position.y = -52;
const shadeTilt = new THREE.Group();
shadeTilt.rotation.x = 0.16; // tip it toward us so the glowing inside shows
shadeTilt.add(outer, inner, cap, bulb);
head.add(shadeTilt);
// a faint cone of light under the shade
const beamMat = new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const beam = new THREE.Mesh(new THREE.CylinderGeometry(62, 1, 1, 48, 1, true), beamMat);
beam.geometry.translate(0, -0.5, 0);
lamp.add(beam);
const glow = new THREE.PointLight(WARM, 0, 600, 1.2);
glow.position.set(0, -40, 60);
head.add(glow);

// pull chain: beads hanging from the shade rim, plus a teal pull
const BEADS = 16, SEG = 9;
const beadGeo = new THREE.SphereGeometry(2.6, 12, 8);
const beadMat = new THREE.MeshStandardMaterial({ color: 0xb9b2a2, metalness: 0.85, roughness: 0.3 });
const beads = new THREE.InstancedMesh(beadGeo, beadMat, BEADS);
scene.add(beads);
const pullKnob = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 22, 20), new THREE.MeshStandardMaterial({ color: TEAL, roughness: 0.35, metalness: 0.3 }));
scene.add(pullKnob);
const chain = Array.from({ length: BEADS + 1 }, () => ({ x: 0, y: 0, px: 0, py: 0 }));

let footR = 0;
function coneFoot(r) {
  if (Math.abs(r - footR) < 1) return;
  footR = r;
  beam.geometry.dispose();
  beam.geometry = new THREE.CylinderGeometry(58 * head.scale.x, r, 1, 48, 1, true);
  beam.geometry.translate(0, -0.5, 0);
}

/* ---------- state ---------- */

let W = 0, H = 0, pivot = { x: 0, y: 0 };
let angle = 0.18, omega = 0;
let on = false;           // light theme
let flood = 0;            // 0 = pool only, 1 = whole page lit
let dragging = false, dragPt = null, dragStartY = 0, maxPull = 0;
const pullBtn = document.getElementById("pull");

function layout() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H, false);
  camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = -H;
  camera.updateProjectionMatrix();
  const narrow = W < 820;
  pivot = { x: W * (narrow ? 0.8 : 0.74), y: 0 };
  cordLen.v = H * (narrow ? 0.12 : 0.2);
  const s = narrow ? 0.72 : 1;
  head.scale.setScalar(s);
  resetChain();
}

// world position of a point given in the swinging lamp's local frame (pixels, y down)
function lampPoint(lx, ly) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: pivot.x + lx * c - ly * s, y: pivot.y + lx * s + ly * c };
}
function chainAnchor() {
  const sc = head.scale.x;
  return lampPoint(44 * sc, cordLen.v + 50 * sc);
}
function resetChain() {
  const a = chainAnchor();
  chain.forEach((p, i) => { p.x = p.px = a.x; p.y = p.py = a.y + i * SEG; });
}

/* ---------- input ---------- */

pullBtn.addEventListener("pointerdown", (e) => {
  dragging = true;
  pullBtn.setPointerCapture?.(e.pointerId);
  dragPt = { x: e.clientX, y: e.clientY };
  dragStartY = chain[BEADS].y;
  maxPull = 0;
});
pullBtn.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  dragPt = { x: e.clientX, y: e.clientY };
});
const release = () => {
  if (!dragging) return;
  dragging = false;
  dragPt = null;
  if (maxPull > 26) toggle();
};
pullBtn.addEventListener("pointerup", release);
pullBtn.addEventListener("pointercancel", release);
pullBtn.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    const end = chain[BEADS];
    end.y += 30; // a quick tug
    toggle();
  }
});

function toggle() {
  on = !on;
  omega += (on ? 1 : -1) * 0.9;
  pullBtn.setAttribute("aria-pressed", on);
  root.style.background = on ? "#f5e6c6" : "#1b1d20";
  root.classList.toggle("lit", on);
}

/* ---------- loop ---------- */

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
let last = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - (last || now)) / 1000);
  last = now;
  const t = now / 1000;

  // chain (verlet), top bead pinned to the shade
  const steps = 3, h = dt / steps;
  for (let s = 0; s < steps; s++) {
    const a = chainAnchor();
    chain[0].x = a.x; chain[0].y = a.y;
    for (let i = 1; i <= BEADS; i++) {
      const p = chain[i];
      const vx = (p.x - p.px) * 0.992, vy = (p.y - p.py) * 0.992;
      p.px = p.x; p.py = p.y;
      p.x += vx + Math.sin(t * 0.9 + i * 0.2) * 6 * h * h;
      p.y += vy + 1800 * h * h;
    }
    if (dragging && dragPt) {
      const end = chain[BEADS];
      end.x += (dragPt.x - end.x) * 0.6;
      end.y += (dragPt.y - end.y) * 0.6;
    }
    for (let k = 0; k < 8; k++) {
      for (let i = 0; i < BEADS; i++) {
        const A = chain[i], B = chain[i + 1];
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1;
        const diff = (d - SEG) / d;
        if (i === 0) { B.x -= dx * diff; B.y -= dy * diff; }
        else { A.x += dx * diff * 0.5; A.y += dy * diff * 0.5; B.x -= dx * diff * 0.5; B.y -= dy * diff * 0.5; }
      }
    }
  }
  // a taut chain tugs the lamp: torque from how far the end is pulled
  const end = chain[BEADS];
  const a0 = chainAnchor();
  const stretch = Math.hypot(end.x - a0.x, end.y - a0.y) - BEADS * SEG;
  if (dragging) {
    maxPull = Math.max(maxPull, end.y - dragStartY);
    const tug = Math.max(0, (dragPt ? Math.hypot(dragPt.x - a0.x, dragPt.y - a0.y) : 0) - BEADS * SEG);
    const dir = Math.atan2(pivot.x - dragPt.x, dragPt.y - pivot.y);
    omega += (dir - angle) * Math.min(1, tug / 60) * 8 * dt;
  }
  // pendulum
  omega += (-angle * 5.5 - omega * 0.9) * dt;
  angle += omega * dt;
  void stretch;

  // place the lamp
  const sc = head.scale.x;
  lamp.position.set(pivot.x, -pivot.y, 0);
  lamp.rotation.z = -angle;
  cord.scale.y = cordLen.v;
  cord.position.y = -cordLen.v / 2;
  head.position.y = -cordLen.v;

  flood += ((on ? 1 : 0) - flood) * (1 - Math.exp(-dt * (on ? 2.6 : 3.4)));
  bulbMat.emissiveIntensity = 1.1 + flood * 1.4;
  innerMat.emissiveIntensity = 0.55 + flood * 0.6;
  glow.intensity = 1.5 + flood * 2;

  for (let i = 0; i < BEADS; i++) {
    m4.compose(v.set(chain[i + 1].x, -chain[i + 1].y, 30), q.identity(), one);
    beads.setMatrixAt(i, m4);
  }
  beads.instanceMatrix.needsUpdate = true;
  const pe = chain[BEADS], pp = chain[BEADS - 1];
  pullKnob.position.set(pe.x, -pe.y - 10, 30);
  pullKnob.rotation.z = Math.atan2(pe.x - pp.x, pe.y - pp.y);
  pullBtn.style.transform = `translate(${pe.x}px, ${pe.y + 10}px)`;

  // the pool of light, thrown down along the lamp's axis
  const poolDist = H * (W < 820 ? 0.5 : 0.36);
  const pool = lampPoint(0, cordLen.v + 60 * sc + poolDist);
  const baseR = Math.min(W, H) * (W < 820 ? 0.42 : 0.3);
  beam.position.y = -(cordLen.v + 60 * sc);
  beam.scale.set(1, poolDist, 1);
  beamMat.opacity = 0.075 * (1 - flood);
  // widen the cone's foot to the pool by stretching x/z of the lower ring
  beam.scale.x = beam.scale.z = 1;
  coneFoot(baseR * 0.62);
  const full = Math.hypot(W, H) * 1.6;
  const r = baseR + (full - baseR) * flood * flood + Math.sin(t * 7) * 1.5;
  root.style.setProperty("--px", pool.x.toFixed(1) + "px");
  root.style.setProperty("--py", (pool.y + scrollY).toFixed(1) + "px");
  root.style.setProperty("--r", r.toFixed(1) + "px");

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

addEventListener("resize", layout);
await document.fonts.ready;
layout();
requestAnimationFrame(frame);
