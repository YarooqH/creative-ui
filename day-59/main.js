// Lantern Wishes: a river at night under a low moon. Each wish written in
// the box becomes a paper lantern: it sits on the water by you, its wick
// catches, it lifts off and drifts upstream to join the others. The water
// carries a silver path from the moon and an apricot streak under every
// lantern.

import * as THREE from "three";

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const INDIGO = new THREE.Color("#10143f");
scene.fog = new THREE.FogExp2(new THREE.Color("#1a1f5a"), 0.012);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
const CAM = new THREE.Vector3(0, 1.7, 9);
camera.position.copy(CAM);
camera.lookAt(0, 2.6, -40);

// sky: indigo dome, lighter at the horizon
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#070a2a") }, low: { value: new THREE.Color("#2a3175") } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
  fragmentShader: "uniform vec3 top; uniform vec3 low; varying vec3 vP; void main(){ float h = clamp(vP.y * 3.2, 0., 1.); gl_FragColor = vec4(mix(low, top, pow(h, .6)), 1.); }",
}));
scene.add(sky);

// stars
{
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI - Math.PI, e = 0.05 + Math.pow(Math.random(), 0.7) * 1.2;
    pos.set([Math.cos(a) * Math.cos(e) * 250, Math.sin(e) * 250, Math.sin(a) * Math.cos(e) * 250], i * 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: "#dfe4f5", size: 1.1, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
}

// soft round textures drawn once
function radial(stops, size = 128) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const x = c.getContext("2d"), gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => gr.addColorStop(o, col)); x.fillStyle = gr; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = radial([[0, "rgba(255,200,140,1)"], [0.18, "rgba(247,168,94,0.55)"], [0.5, "rgba(247,140,70,0.12)"], [1, "rgba(247,140,70,0)"]]);
const moonTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  const gr = x.createRadialGradient(110, 110, 10, 128, 128, 120); gr.addColorStop(0, "#fbfcff"); gr.addColorStop(1, "#cfd6e6");
  x.fillStyle = gr; x.beginPath(); x.arc(128, 128, 118, 0, 7); x.fill();
  x.fillStyle = "rgba(150,160,190,0.25)";
  [[90, 100, 22], [160, 80, 14], [150, 160, 28], [96, 170, 12], [185, 130, 10]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

// the moon, low and large over the far bend
const MOON = new THREE.Vector3(-14, 14, -150);
const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, transparent: true }));
moon.position.copy(MOON); moon.scale.setScalar(26); scene.add(moon);
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial([[0, "rgba(220,228,250,0.55)"], [0.35, "rgba(160,175,230,0.18)"], [1, "rgba(120,130,210,0)"]]), fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
halo.position.copy(MOON).add(new THREE.Vector3(0, 0, 1)); halo.scale.setScalar(120); scene.add(halo);

// far banks and near reeds as silhouettes
function silhouette(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const hills = silhouette(2048, 256, (x, w, h) => {
  x.fillStyle = "#0b0e33"; x.beginPath(); x.moveTo(0, h);
  for (let i = 0; i <= w; i += 8) x.lineTo(i, h * 0.6 - Math.sin(i * 0.004) * 34 - Math.sin(i * 0.013 + 1) * 14);
  x.lineTo(w, h); x.fill();
  // rounded tree clumps along the ridge
  for (let i = 0; i < w; i += 14 + Math.random() * 30) {
    const y = h * 0.6 - Math.sin(i * 0.004) * 34 - Math.sin(i * 0.013 + 1) * 14, r = 6 + Math.random() * 14;
    x.beginPath(); x.arc(i, y - r * 0.4, r, 0, 7); x.fill();
  }
});
const far = new THREE.Mesh(new THREE.PlaneGeometry(420, 52), new THREE.MeshBasicMaterial({ map: hills, transparent: true, fog: false, depthWrite: false }));
far.position.set(0, 9, -140); scene.add(far);
for (const side of [-1, 1]) {
  const bank = silhouette(1024, 512, (x, w, h) => {
    x.fillStyle = "#070924";
    const ridge = (i) => h * 0.66 - Math.sin(i * 0.01) * 16 - Math.sin(i * 0.031) * 8;
    x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= w; i += 4) x.lineTo(i, ridge(i));
    x.lineTo(w, h); x.fill();
    // willows and alders: stacked round crowns
    for (let i = 20; i < w; i += 40 + Math.random() * 90) {
      const base = ridge(i), th = 50 + Math.random() * 110;
      x.fillRect(i - 2, base - th * 0.6, 4, th * 0.6);
      for (let k = 0; k < 7; k++) { const r = th * (0.18 + Math.random() * 0.14); x.beginPath(); x.arc(i + (Math.random() - 0.5) * th * 0.5, base - th * (0.55 + Math.random() * 0.4), r, 0, 7); x.fill(); }
    }
    x.strokeStyle = "#070924"; x.lineWidth = 3;
    for (let k = 0; k < 140; k++) { const rx = Math.random() * w, rh = 40 + Math.random() * 90; x.beginPath(); x.moveTo(rx, h); x.quadraticCurveTo(rx + 6, h - rh * 0.6, rx + (Math.random() - 0.5) * 30, h - rh - 120); x.stroke(); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(160, 16), new THREE.MeshBasicMaterial({ map: bank, transparent: true, depthWrite: false }));
  m.position.set(side * 14, 4.2, -60); m.rotation.y = -side * Math.PI / 2.25; scene.add(m);
}

// the river
const MAX = 48;
const lanternU = Array.from({ length: MAX }, () => new THREE.Vector4(0, -99, 0, 0));
const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1), new THREE.ShaderMaterial({
  fog: false,
  uniforms: { t: { value: 0 }, cam: { value: CAM }, moon: { value: MOON }, lan: { value: lanternU }, deep: { value: new THREE.Color("#080b2a") }, far: { value: new THREE.Color("#262d6c") }, silver: { value: new THREE.Color("#d3dae8") }, apricot: { value: new THREE.Color("#f7a85e") } },
  vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `
    uniform float t; uniform vec3 cam, moon, deep, far, silver, apricot; uniform vec4 lan[${MAX}];
    varying vec3 vW;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      float dist = cam.z - vW.z;
      vec3 col = mix(deep, far, smoothstep(5., 140., dist));
      // ripples: stretched noise drifting downstream (toward the viewer)
      vec2 q = vec2(vW.x * 1.6, vW.z * 7.0 - t * 1.4);
      float rip = noise(q) * .6 + noise(q * 2.3 + 7.) * .4;
      float glint = smoothstep(.5, .9, rip);
      // the moon's path: a column under the moon, widening toward us
      float k = (vW.z - cam.z) / (moon.z - cam.z);
      float px = cam.x + (moon.x - cam.x) * k;
      float w = .5 + dist * .05;
      float path = exp(-pow((vW.x - px) / w, 2.)) * (.25 + glint * 1.2) * smoothstep(1., 12., dist);
      col += silver * path * .7;
      // lantern streaks
      for (int i = 0; i < ${MAX}; i++) {
        vec4 L = lan[i];
        if (L.w <= 0.) continue;
        float dx = vW.x - L.x, dz = vW.z - L.z;
        float len = .6 + L.y * .9;
        float s = exp(-dx * dx * 7.) * exp(-pow(max(dz, -.3 * len) / len, 2.)) * step(-len * 1.2, dz);
        col += apricot * s * L.w * (.25 + glint * 1.1) * .8;
      }
      col = mix(col, far * .9, smoothstep(60., 190., dist) * .7);
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
}));
water.rotation.x = -Math.PI / 2; scene.add(water);

// lanterns
const font = '"Bellefair", serif';
function paper(wish, big) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const x = c.getContext("2d");
  const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#ffd7a3"); gr.addColorStop(0.5, "#ffc184"); gr.addColorStop(1, "#f39a52");
  x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
  // bamboo ribs and paper seams
  x.fillStyle = "rgba(150, 70, 20, 0.18)"; for (let i = 0; i < 512; i += 64) x.fillRect(i, 0, 3, 256);
  x.fillRect(0, 20, 512, 4); x.fillRect(0, 232, 512, 4);
  // the wish, centred on the side that faces the river bank
  x.fillStyle = "#5a2a12"; x.textAlign = "center"; x.textBaseline = "middle";
  const words = wish.split(/\s+/), lines = []; let cur = "";
  for (const wd of words) { if ((cur + " " + wd).trim().length > 12 && cur) { lines.push(cur); cur = wd; } else cur = (cur + " " + wd).trim(); }
  if (cur) lines.push(cur);
  const fs = big ? (lines.length > 2 ? 40 : 50) : 34;
  x.font = `${fs}px ${font}`;
  lines.slice(0, 4).forEach((l, i, a) => x.fillText(l, 256, 128 + (i - (a.length - 1) / 2) * fs * 1.05));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const bodyGeo = new THREE.CylinderGeometry(0.34, 0.27, 0.7, 24, 1, true, Math.PI, Math.PI * 2);
const capGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.04, 24);
const baseGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.05, 24);
const rimMat = new THREE.MeshBasicMaterial({ color: "#3a1c10" });

const SEED = ["rain for the garden", "Nani's knees", "pass on Thursday", "a quiet year", "find the cat", "her new job", "come home soon", "more letters", "the bakery opens", "sleep through", "one more summer", "brave enough", "the test is clear", "good harvest", "dad's boat", "a small house", "say yes", "forgive me", "first steps", "find my way"];
const lanterns = [];
function makeLantern(wish, opts) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map: paper(wish, opts.big), side: THREE.DoubleSide, transparent: true });
  const body = new THREE.Mesh(bodyGeo, mat);
  const cap = new THREE.Mesh(capGeo, rimMat); cap.position.y = 0.36;
  const base = new THREE.Mesh(baseGeo, rimMat); base.position.y = -0.36;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(2.6);
  g.add(body, cap, base, glow);
  scene.add(g);
  const L = Object.assign({ g, mat, glow, lit: 0, fade: 0, age: 0, phase: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.3 }, opts);
  g.position.copy(L.pos);
  lanterns.push(L);
  return L;
}
function seedLantern(i, z) {
  const pos = new THREE.Vector3((Math.random() - 0.5) * 14, 0.4 + Math.random() * 3.4, z ?? -8 - Math.random() * 90);
  return makeLantern(SEED[i % SEED.length], { pos, lit: 1, fade: z === undefined ? 1 : 0, speed: 0.7 + Math.random() * 0.5, rise: 0.02 + Math.random() * 0.05, mine: false });
}
for (let i = 0; i < 30; i++) seedLantern(i);

// a new wish
const form = document.getElementById("wish"), input = document.getElementById("text"), note = document.getElementById("note");
let noteTimer = 0;
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const wish = input.value.trim(); if (!wish) return;
  input.value = "";
  const L = makeLantern(wish, { pos: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.38, 0.6), lit: 0, fade: 1, speed: 0, rise: 0, mine: true, big: true });
  L.g.rotation.y = 0; L.spin = 0;
  note.textContent = "Lit. Let it go."; note.classList.add("show"); clearTimeout(noteTimer);
  noteTimer = setTimeout(() => note.classList.remove("show"), 2600);
});

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 68 : 50; camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

let mx = 0, my = 0;
addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

const clock = new THREE.Clock();
let time = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta()); time += dt;
  // camera breathes a little with the pointer
  camera.position.x += (CAM.x + mx * 0.8 - camera.position.x) * 0.03;
  camera.position.y += (CAM.y - my * 0.3 - camera.position.y) * 0.03;
  camera.lookAt(mx * 2, 2.6, -40);

  for (let i = lanterns.length - 1; i >= 0; i--) {
    const L = lanterns[i]; L.age += dt;
    if (L.mine) {
      // catch, glow, then lift off and follow the river up
      L.lit = Math.min(1, L.age / 1.2);
      if (L.age > 2.4) {
        const k = L.age - 2.4;
        L.speed = Math.min(1.6, k * 0.6); L.rise = Math.min(0.4, k * 0.2) * Math.max(0, 1 - (L.g.position.y - 2.2) / 2);
      }
    }
    L.fade = Math.min(1, L.fade + dt * 0.5);
    const p = L.g.position;
    p.z -= L.speed * dt; p.y += L.rise * dt;
    p.x += Math.sin(time * 0.4 + L.phase) * 0.12 * dt * L.speed;
    const onWater = p.y < 0.45;
    const bob = onWater ? Math.sin(time * 1.6 + L.phase) * 0.02 : Math.sin(time * 0.9 + L.phase) * 0.04;
    L.g.children[0].position.y = bob; L.g.children[1].position.y = 0.36 + bob; L.g.children[2].position.y = -0.36 + bob; L.glow.position.y = bob;
    L.g.rotation.y += L.spin * dt;
    const flick = 0.9 + Math.sin(time * 13 + L.phase * 3) * 0.04 + Math.sin(time * 7.3 + L.phase) * 0.05;
    const lit = L.lit * flick, vis = L.fade * (p.z < -110 ? Math.max(0, 1 - (-110 - p.z) / 20) : 1);
    L.mat.color.setScalar(0.28 + 0.72 * lit); L.mat.opacity = vis;
    L.glow.material.opacity = lit * vis; L.glow.scale.setScalar(2.2 + lit * 0.8);
    if (p.z < -130) {
      scene.remove(L.g); L.mat.map.dispose(); L.mat.dispose(); L.glow.material.dispose(); lanterns.splice(i, 1);
      if (!L.mine) seedLantern(Math.floor(Math.random() * 99), -20 - Math.random() * 40);
    }
  }
  // feed the nearest lanterns to the water
  const byDist = lanterns.slice().sort((a, b) => b.g.position.z - a.g.position.z);
  for (let i = 0; i < MAX; i++) {
    const L = byDist[i];
    if (L) lanternU[i].set(L.g.position.x, L.g.position.y, L.g.position.z, L.lit * L.fade * (L.g.position.z < -110 ? 0 : 1));
    else lanternU[i].w = 0;
  }
  water.material.uniforms.t.value = time;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
document.fonts.load('40px "Bellefair"').then(() => requestAnimationFrame(frame));
