// Lantern Wishes: a wide river at night under a low moon, with sky lanterns
// drifting upstream. Each lantern carries someone's wish, written on its
// paper; tap one to read it. Write your own and it lights in front of you,
// fills with flame, lifts off and joins the others.
//
// The look: a mirror-rendered river broken up by flowing wave normals, a sky
// shader with a cratered moon, thin cloud and twinkling stars, moonlit hills
// that fade layer by layer into haze, drifting ground mist, and lanterns
// whose paper is lit from a flame inside (hot at the wick, deeper orange
// where the paper is seen edge-on or doubled at a seam). Bloom, ACES tone
// mapping and a little grain finish it.

import * as THREE from "three";
import { EffectComposer } from "../shared/vendor/three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "../shared/vendor/three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "../shared/vendor/three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "../shared/vendor/three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "../shared/vendor/three/addons/postprocessing/ShaderPass.js";
import { Reflector } from "../shared/vendor/three/addons/objects/Reflector.js";
import * as wishes from "./wishes.js";

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
const DPR = Math.min(devicePixelRatio, 1.75);
renderer.setPixelRatio(DPR);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const FOG = new THREE.Color("#1a2157");
const FOGD = 0.0085;
scene.fog = new THREE.FogExp2(FOG, FOGD);

const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1200);
const MOON_DIR = new THREE.Vector3(0.17, 0.3, -0.94).normalize();

// ---------------------------------------------------------------- noise
const NOISE = /* glsl */ `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float hash3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0., w = .5; for (int i = 0; i < 5; i++){ a += w * noise(p); p = p * 2.03 + 17.1; w *= .5; } return a; }
`;

// JS twins for building terrain
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y, o = 5) { let a = 0, w = 0.5; for (let i = 0; i < o; i++) { a += w * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; w *= 0.5; } return a; }
function ridged(x, y) { let a = 0, w = 0.5; for (let i = 0; i < 5; i++) { a += w * (1 - Math.abs(vnoise(x, y) * 2 - 1)) ** 2; x = x * 2.1 + 3.3; y = y * 2.1 + 7.7; w *= 0.5; } return a; }

// ---------------------------------------------------------------- the valley
const riverX = (z) => 7 * Math.sin(z * 0.0105 + 0.4) + 2.6 * Math.sin(z * 0.029 + 1.3);
const halfW = (z) => 13 + Math.max(0, -z) * 0.03 + Math.max(0, z) * 0.3;
function height(x, z) {
  const d = Math.abs(x - riverX(z)) - halfW(z);
  if (d < 0) return -1.6 + Math.max(0, 1 + d / 3) * 1.6;
  let h = 0.8 * Math.min(1, d / 5) + Math.max(0, d - 5) ** 1.15 * 0.11;
  h += (fbm(x * 0.025, z * 0.025) - 0.45) * 9 * Math.min(1, Math.max(0, (d - 4) / 26));
  h *= 0.5 + 0.5 * Math.min(1, Math.max(0, (10 - z) / 70));
  // far range of mountains, folded and ridged
  const far = Math.min(1, Math.max(0, (-z - 230) / 120));
  h += far * (24 + ridged(x * 0.008, z * 0.01) * 70) * Math.min(1, Math.max(0, (d + 6) / 110)) ** 1.4;
  return h;
}
const CAM = new THREE.Vector3(riverX(12), 1.55, 12);
camera.position.copy(CAM);

{
  const W = 760, D = 600, geo = new THREE.PlaneGeometry(W, D, 300, 240);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 40 - D / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const mud = new THREE.Color("#0b0d16"), moss = new THREE.Color("#121a2b"), rock = new THREE.Color("#1f2740"), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + riverX(pos.getZ(i)) * 0.6, z = pos.getZ(i);
    pos.setX(i, x);
    const y = height(x, z); pos.setY(i, y);
    const d = Math.abs(x - riverX(z)) - halfW(z);
    c.copy(d < 2.5 ? mud : moss).lerp(rock, Math.min(1, Math.max(0, (y - 35) / 40)));
    c.multiplyScalar(0.8 + fbm(x * 0.2, z * 0.2, 3) * 0.4);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })));
}

// moonlight from over the far bend, a dim sky fill
const moonLight = new THREE.DirectionalLight("#9fb2ff", 1.5);
moonLight.position.copy(MOON_DIR).multiplyScalar(100);
scene.add(moonLight, new THREE.HemisphereLight("#2b3676", "#05060d", 1.1));

// trees: tiered pines on the slopes, round alders and reeds by the water
function jitter(geo, amt, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = h2(i + seed, seed * 3.1) - 0.5, y = p.getY(i);
    p.setX(i, p.getX(i) * (1 + k * amt)); p.setZ(i, p.getZ(i) * (1 + (h2(seed, i) - 0.5) * amt)); p.setY(i, y + k * amt * 0.1);
  }
  geo.computeVertexNormals(); return geo;
}
const pineProfile = [[0.05, 0], [0.05, 0.12], [0.42, 0.16], [0.2, 0.3], [0.36, 0.33], [0.16, 0.5], [0.28, 0.52], [0.11, 0.68], [0.19, 0.7], [0.06, 0.86], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y));
const pineGeo = jitter(new THREE.LatheGeometry(pineProfile, 8), 0.14, 4);
const alderGeo = jitter(new THREE.IcosahedronGeometry(1, 3), 0.22, 9);
const reedGeo = new THREE.ConeGeometry(0.02, 1, 3, 1, true); reedGeo.translate(0, 0.5, 0);
const treeMat = new THREE.MeshLambertMaterial({ color: "#0c1222" });
const reedMat = new THREE.MeshLambertMaterial({ color: "#151a26" });
function plant(geo, mat, n, pick) {
  const mesh = new THREE.InstancedMesh(geo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  let k = 0, tries = 0;
  while (k < n && tries++ < n * 40) {
    const r = pick(); if (!r) continue;
    e.set((Math.random() - 0.5) * (r.tilt || 0.08), Math.random() * 6.28, (Math.random() - 0.5) * (r.tilt || 0.08));
    m.compose(p.set(r.x, r.y, r.z), q.setFromEuler(e), s.set(r.sx, r.sy, r.sx));
    mesh.setMatrixAt(k++, m);
  }
  mesh.count = k; scene.add(mesh); return mesh;
}
plant(pineGeo, treeMat, 5200, () => {
  const z = 30 - Math.random() * 330, x = riverX(z) + (Math.random() < 0.5 ? -1 : 1) * (halfW(z) + 2.5 + Math.random() ** 1.6 * 140);
  const y = height(x, z);
  if (y > 60 || fbm(x * 0.04, z * 0.04, 3) < 0.38 || Math.hypot(x - CAM.x, z - CAM.z) < 26) return null;
  const t = (4 + Math.random() * 8) * Math.min(1, 0.55 + Math.max(0, 12 - z) / 80);
  const tt = Math.min(t, Math.hypot(x - CAM.x, z - CAM.z) * 0.12);
  return { x, y: y - 0.3, z, sx: tt * (0.34 + Math.random() * 0.12), sy: tt };
});
plant(alderGeo, treeMat, 900, () => {
  const z = -4 - Math.random() * 230, x = riverX(z) + (Math.random() < 0.5 ? -1 : 1) * (halfW(z) + 1 + Math.random() * 10);
  const sz = 1.6 + Math.random() * 2.6;
  return { x, y: height(x, z) + sz * 0.9, z, sx: sz, sy: sz * (1.1 + Math.random() * 0.5), tilt: 0.3 };
});
plant(reedGeo, reedMat, 2600, () => {
  const z = 16 - Math.random() * 110, side = Math.random() < 0.5 ? -1 : 1, x = riverX(z) + side * (halfW(z) - 1.6 + Math.random() * 3);
  return { x, y: -0.15, z, sx: 1, sy: 0.6 + Math.random() * 1.3, tilt: 0.5 };
});

// ---------------------------------------------------------------- sky
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    uTime: { value: 0 }, uMoonDir: { value: MOON_DIR },
    uZen: { value: new THREE.Color("#02030f") }, uHor: { value: new THREE.Color("#1c2460") }, uGlow: { value: new THREE.Color("#5468c0") },
  },
  vertexShader: "varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }",
  fragmentShader: NOISE + /* glsl */ `
    uniform float uTime; uniform vec3 uMoonDir, uZen, uHor, uGlow; varying vec3 vP;
    void main(){
      vec3 d = normalize(vP); float y = d.y;
      vec3 col = mix(uHor, uZen, pow(smoothstep(-.02, .75, y), .5));
      float ang = acos(clamp(dot(d, uMoonDir), -1., 1.));
      col += uGlow * (exp(-ang * 14.) * .6 + exp(-ang * 3.) * .22 + exp(-ang * .9) * .05);
      // thin high cloud, thicker low down, silvered toward the moon
      vec2 cp = d.xz / (max(y, .015) + .18);
      float c = fbm(cp * vec2(.9, 2.2) + vec2(uTime * .006, 3.)) * .7 + fbm(cp * 4. - uTime * .004) * .3;
      float cl = smoothstep(.48, .8, c) * smoothstep(0., .12, y) * (1. - smoothstep(.25, .6, y));
      vec3 cloudCol = uHor * .7 + uGlow * exp(-ang * 3.) * 1.6;
      // stars, twinkling, thinning into the haze
      float st = 0.;
      for (int k = 0; k < 2; k++) {
        vec3 sp = d * (k == 0 ? 150. : 260.), cell = floor(sp);
        float r = hash3(cell + float(k) * 71.);
        if (r > .965) {
          vec3 off = vec3(hash3(cell + 1.), hash3(cell + 2.), hash3(cell + 3.)) - .5;
          float dist = length(fract(sp) - .5 - off * .6);
          float b = pow(hash3(cell + 5.), 6.) * 5. + .35;
          float tw = .75 + .25 * sin(uTime * (1.5 + r * 30.) + r * 400.);
          st += smoothstep(.16, .0, dist) * b * tw;
        }
      }
      vec3 band = normalize(vec3(.55, .62, .55));
      float mw = exp(-pow(dot(d, band) * 3.2, 2.)) * smoothstep(.4, .9, fbm(d.xy * 7. + d.z * 3.));
      col += vec3(.55, .6, .9) * mw * .06;
      col += vec3(.85, .9, 1.) * st * smoothstep(.04, .3, y) * (1. - exp(-ang * 6.));
      col = mix(col, cloudCol, cl * .6);
      // the moon: limb-darkened, with maria
      float R = .036;
      if (ang < R * 1.05) {
        vec3 u = normalize(cross(uMoonDir, vec3(0, 1, 0))), w = cross(u, uMoonDir);
        vec2 q = vec2(dot(d, u), dot(d, w)) / R;
        float rr = dot(q, q), limb = sqrt(max(0., 1. - rr));
        float mar = fbm(q * 1.8 + 4.) * .7 + fbm(q * 6. + 1.) * .3;
        vec3 mc = vec3(1., .96, .88) * (.55 + .45 * limb) * (1. - smoothstep(.4, .62, mar) * .4) * 1.7;
        col = mix(col, mc, smoothstep(1., .94, sqrt(rr)) * (1. - cl * .75));
      }
      gl_FragColor = vec4(col, 1.);
    }`,
}));
sky.frustumCulled = false; sky.renderOrder = -1;
scene.add(sky);

// ---------------------------------------------------------------- the river
const waterShader = {
  name: "River",
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: { value: 0 }, uMoonDir: { value: MOON_DIR }, uDeep: { value: new THREE.Color("#03040e") }, uFog: { value: FOG }, uFogD: { value: FOGD },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: NOISE + /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uFogD; uniform vec3 uMoonDir, uDeep, uFog;
    varying vec4 vUv; varying vec3 vW;
    float wave(vec2 p){
      float t = uTime;
      float a = noise(p * vec2(.22, .7) - vec2(0., t * .35));
      a += .5 * noise(p * vec2(.6, 1.8) + vec2(t * .08, -t * .8));
      a += .25 * noise(p * vec2(1.5, 4.2) + vec2(-t * .15, -t * 1.4));
      a += .13 * noise(p * vec2(3.6, 9.) + vec2(t * .2, -t * 2.2));
      return a;
    }
    void main(){
      float dist = length(vW - cameraPosition);
      vec2 p = vW.xz; float e = .04;
      float h0 = wave(p), hx = (wave(p + vec2(e, 0.)) - h0) / e, hz = (wave(p + vec2(0., e)) - h0) / e;
      float k = .42 / (1. + dist * .035);
      vec3 n = normalize(vec3(-hx * k, 1., -hz * k));
      vec3 v = normalize(cameraPosition - vW);
      vec2 uv = vUv.xy / vUv.w + vec2(n.x * .05, n.z * .16);
      vec3 refl = texture2D(tDiffuse, clamp(uv, .001, .999)).rgb;
      float fres = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.);
      fres = mix(.32, 1., fres);
      vec3 col = mix(uDeep, refl, fres);
      vec3 r = reflect(-v, n);
      col += vec3(.85, .9, 1.) * pow(max(dot(r, uMoonDir), 0.), 1400.) * 6. * smoothstep(12., 60., dist);
      col = mix(col, uFog, 1. - exp(-pow(uFogD * dist, 2.)));
      gl_FragColor = vec4(col, 1.);
    }`,
};
const reflW = () => Math.round(innerWidth * DPR * 0.5), reflH = () => Math.round(innerHeight * DPR * 0.5);
const water = new Reflector(new THREE.PlaneGeometry(1400, 1400), { shader: waterShader, textureWidth: reflW(), textureHeight: reflH(), clipBias: 0.002, multisample: 0 });
water.rotation.x = -Math.PI / 2;
water.position.set(0, 0, -300);
scene.add(water);

// ---------------------------------------------------------------- mist
const mistMat = (op, scale) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: { uTime: { value: 0 }, uOp: { value: op }, uScale: { value: scale }, uMoonDir: { value: MOON_DIR }, uCol: { value: new THREE.Color("#7f8cc9") } },
  vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: NOISE + /* glsl */ `
    uniform float uTime, uOp, uScale; uniform vec3 uMoonDir, uCol; varying vec3 vW;
    void main(){
      vec2 p = vW.xz * vec2(.03, .05) * uScale;
      float m = fbm(p + vec2(uTime * .012, uTime * .03)) * .65 + fbm(p * 2.7 - vec2(uTime * .02, 0.)) * .35;
      m = smoothstep(.38, .82, m);
      vec3 toP = vW - cameraPosition; float dist = length(toP);
      float lit = .55 + 1.6 * pow(max(dot(normalize(toP), uMoonDir), 0.), 10.);
      float a = m * uOp * smoothstep(3., 22., dist) * (1. - smoothstep(180., 420., dist));
      gl_FragColor = vec4(uCol * .32 * lit, a);
    }`,
});
const mists = [[0.35, 0.48, 1], [1.2, 0.3, 0.8], [2.8, 0.16, 0.6], [6, 0.1, 0.45]].map(([y, op, s]) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), mistMat(op, s));
  m.rotation.x = -Math.PI / 2; m.position.set(0, y, -300); m.renderOrder = 2; scene.add(m); return m;
});

// ---------------------------------------------------------------- lanterns
const glowTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.2, "rgba(255,255,255,0.45)"); g.addColorStop(0.5, "rgba(255,255,255,0.1)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();

// the paper shape of a sky lantern: a narrow open mouth swelling to a domed top
const profile = [[0.225, 0], [0.25, 0.06], [0.29, 0.18], [0.325, 0.32], [0.35, 0.47], [0.36, 0.6], [0.355, 0.71], [0.335, 0.81], [0.295, 0.89], [0.23, 0.955], [0.14, 0.99], [0.0, 1.005]];
const bodyGeo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 48);
const hoopGeo = new THREE.TorusGeometry(0.225, 0.007, 5, 48); hoopGeo.rotateX(Math.PI / 2);
const wireGeo = new THREE.BoxGeometry(0.45, 0.004, 0.004); wireGeo.translate(0, 0.02, 0);
const cellGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12); cellGeo.translate(0, 0.02, 0);

const paperShader = {
  vertexShader: /* glsl */ `
    uniform float uTime, uPhase; varying vec3 vN, vWP, vL; varying vec2 vUv;
    void main(){
      vec3 p = position;
      p += normal * sin(uv.y * 17. + uTime * 1.3 + uPhase) * sin(uv.x * 50.27 + uPhase) * .004 * uv.y;
      vL = p; vUv = uv;
      vec4 w = modelMatrix * vec4(p, 1.); vWP = w.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: NOISE + /* glsl */ `
    uniform sampler2D uInk; uniform float uLit, uFade, uTime, uPhase, uHover, uFogD; uniform vec3 uFog, uMoonDir;
    varying vec3 vN, vWP, vL; varying vec2 vUv;
    void main(){
      vec3 n = normalize(vN), v = normalize(cameraPosition - vWP);
      float edge = 1. - abs(dot(n, v));
      float d = length(vL - vec3(0., .07, 0.));
      float flick = .9 + .06 * sin(uTime * 11. + uPhase * 7.) + .04 * sin(uTime * 23.7 + uPhase * 3.) + .03 * noise(vec2(uTime * 6., uPhase));
      float hot = exp(-d * 2.4);
      float fib = noise(vUv * vec2(160., 40.)) * .55 + noise(vUv * vec2(420., 110.)) * .45;
      float mott = fbm(vUv * vec2(9., 5.) + uPhase);
      float seam = smoothstep(.006, .0, abs(fract(vUv.x * 8. + .5) - .5) - .492);
      float thick = 1. + seam * 1.1 + pow(edge, 2.) * 1.6 + (mott - .5) * .5 + (fib - .5) * .3;
      vec3 deep = vec3(.95, .26, .05), core = vec3(1., .72, .38), white = vec3(1., .9, .72);
      vec3 col = mix(core, deep, clamp(thick * .55 - .45 + (1. - hot) * .55, 0., 1.));
      col = mix(col, white, hot * hot * .8);
      float I = (.38 + 3.2 * hot * hot + 1.0 * hot) / thick;
      I *= mix(1., .62, smoothstep(.6, 1.02, vL.y));
      float ink = texture2D(uInk, vUv).a;
      I *= 1. - ink * .82;
      col *= I * uLit * flick * (1. + uHover * .45) * 2.3;
      vec3 paper = vec3(.5, .45, .4) * (.05 + .14 * max(dot(n, uMoonDir), 0.)) * (1. - ink * .7);
      col += paper * (1. - uLit);
      if (!gl_FrontFacing) col *= 1.3;
      float f = 1. - exp(-pow(uFogD * length(vWP - cameraPosition), 2.));
      col = mix(col, uFog, f * mix(1., .45, uLit));
      gl_FragColor = vec4(col, uFade);
    }`,
};

function inkTexture(text) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d");
  const words = text.split(/\s+/), lines = []; let cur = "";
  for (const w of words) { if ((cur + " " + w).trim().length > 11 && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, 5), fs = shown.length > 3 ? 46 : 56;
  x.font = `${fs}px "Bellefair", serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#000";
  // the belly of the lantern faces +z at u = 0.5; write there, brushed slightly
  shown.forEach((l, i) => {
    const y = 230 + (i - (shown.length - 1) / 2) * fs * 1.08;
    x.globalAlpha = 0.9; x.fillText(l, 512, y);
    x.globalAlpha = 0.25; x.fillText(l, 513.5, y + 1);
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

const frameMat = new THREE.MeshBasicMaterial({ color: "#000" });
const lanterns = [];
const flameCol = new THREE.Color("#ffb45a");

function makeLantern(wish, o) {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, fog: false,
    uniforms: { uInk: { value: inkTexture(wish.text) }, uLit: { value: o.lit ?? 1 }, uFade: { value: 0 }, uTime: { value: 0 }, uPhase: { value: Math.random() * 20 }, uHover: { value: 0 }, uFog: { value: FOG }, uFogD: { value: FOGD }, uMoonDir: { value: MOON_DIR } },
    vertexShader: paperShader.vertexShader, fragmentShader: paperShader.fragmentShader,
  });
  const body = new THREE.Mesh(bodyGeo, mat);
  const hoopMat = frameMat.clone();
  const hoop = new THREE.Mesh(hoopGeo, hoopMat), w1 = new THREE.Mesh(wireGeo, hoopMat), w2 = new THREE.Mesh(wireGeo, hoopMat);
  w2.rotation.y = Math.PI / 2;
  const cellMat = new THREE.MeshBasicMaterial({ color: flameCol.clone() });
  const cell = new THREE.Mesh(cellGeo, cellMat);
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: flameCol.clone(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flame.position.y = 0.09; flame.scale.set(0.16, 0.26, 1);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color("#ff8a3a"), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  halo.position.y = 0.45; halo.scale.setScalar(2.4);
  g.add(body, hoop, w1, w2, cell, flame, halo);
  g.rotation.y = Math.PI + (Math.random() - 0.5) * 1.2;
  g.position.copy(o.pos);
  scene.add(g);
  const L = { g, body, mat, hoopMat, cellMat, flame, halo, wish, age: 0, fade: 0, lit: o.lit ?? 1, vel: o.vel || new THREE.Vector3(), spin: (Math.random() - 0.5) * 0.25, phase: Math.random() * 6.28, mine: !!o.mine, held: !!o.mine, hover: 0, gone: false };
  lanterns.push(L);
  return L;
}
function removeLantern(L) {
  scene.remove(L.g); L.mat.uniforms.uInk.value.dispose(); L.mat.dispose(); L.hoopMat.dispose(); L.cellMat.dispose();
  L.flame.material.dispose(); L.halo.material.dispose();
  lanterns.splice(lanterns.indexOf(L), 1);
}

// somewhere upriver, at a height that fits how long it has been drifting
function driftVel() { return new THREE.Vector3(0, 0.14 + Math.random() * 0.2, -(0.55 + Math.random() * 0.6)); }
function placeSky(wish, near) {
  const z = near ? -10 - Math.random() * 60 : -4 - Math.random() ** 1.5 * 240;
  const travelled = Math.max(0, -z - 10);
  const y = 1.5 + travelled * (0.06 + Math.random() * 0.1) + Math.random() * 4;
  const x = riverX(z) + (Math.random() - 0.5) * (halfW(z) * 2.6);
  return makeLantern(wish, { pos: new THREE.Vector3(x, y, z), vel: driftVel() });
}
function releaseFar(wish) {
  // someone else, just now, further up the bank
  const z = -25 - Math.random() * 55, x = riverX(z) + (Math.random() - 0.5) * halfW(z) * 1.6;
  const L = makeLantern(wish, { pos: new THREE.Vector3(x, 0.05, z), lit: 0, vel: new THREE.Vector3() });
  L.launch = 0; return L;
}

// the wish pool: lanterns recycle through it as they leave
let pool = [], poolAt = 0;
const POP = 54;
// each wish flies on one lantern at a time; spare lanterns carry no words
function nextWish() {
  const flying = new Set(lanterns.map((L) => L.wish));
  for (let i = 0; i < pool.length; i++) { const w = pool[poolAt++ % pool.length]; if (!flying.has(w)) return w; }
  return { id: null, text: "", at: 0 };
}

// ---------------------------------------------------------------- post
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.8, 0.6, 1.05);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uAspect; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.13) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 q = (vUv - .5) * vec2(uAspect, 1.);
      c *= 1. - smoothstep(.45, 1.25, length(q)) * .55;
      c += (h(vUv * 1000.) - .5) * .028;
      gl_FragColor = vec4(c, 1.);
    }`,
});
composer.addPass(grade);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  bloom.resolution.set(w * DPR, h * DPR);
  water.getRenderTarget().setSize(reflW(), reflH());
  camera.aspect = w / h; baseFov = w / h < 0.8 ? 64 : 48; camera.fov = baseFov; camera.updateProjectionMatrix();
  grade.uniforms.uAspect.value = w / h;
}
let baseFov = 48;
addEventListener("resize", resize); resize();

// ---------------------------------------------------------------- reading
const card = document.getElementById("card"), cardText = document.getElementById("card-text"), cardWhen = document.getElementById("card-when");
const reportBtn = document.getElementById("report"), note = document.getElementById("note"), count = document.getElementById("count");
let focus = null;
const v3 = new THREE.Vector3();

function screenOf(L, out = v3) { return out.copy(L.g.position).add({ x: 0, y: 0.5, z: 0 }).project(camera); }
function pick(cx, cy) {
  let best = null, bd = Infinity;
  for (const L of lanterns) {
    if (L.fade < 0.5 || L.lit < 0.5 || !L.wish.text) continue;
    const s = screenOf(L); if (s.z > 1) continue;
    const px = (s.x * 0.5 + 0.5) * innerWidth, py = (0.5 - s.y * 0.5) * innerHeight;
    const dist = L.g.position.distanceTo(camera.position);
    const r = Math.max(26, (0.6 / dist) * innerHeight / Math.tan((camera.fov * Math.PI) / 360));
    const dd = Math.hypot(px - cx, py - cy);
    if (dd < r && dd < bd) { bd = dd; best = L; }
  }
  return best;
}
function show(L) {
  focus = L;
  cardText.textContent = L.wish.text;
  cardWhen.textContent = L.mine ? "Your wish" : wishes.ago(L.wish.at);
  reportBtn.hidden = L.mine; reportBtn.textContent = "Report"; reportBtn.disabled = false;
  card.hidden = false; requestAnimationFrame(() => card.classList.add("show"));
}
function hide() { focus = null; card.classList.remove("show"); setTimeout(() => { if (!focus) card.hidden = true; }, 400); }
function readNext() {
  // the nearest lit lantern in view that isn't the one open now
  const cands = lanterns.filter((L) => L !== focus && L.fade > 0.8 && L.lit > 0.8 && L.wish.text && !L.gone).map((L) => ({ L, s: screenOf(L, new THREE.Vector3()) }))
    .filter(({ s }) => s.z < 1 && Math.abs(s.x) < 0.8 && Math.abs(s.y) < 0.75).sort((a, b) => a.L.g.position.distanceTo(camera.position) - b.L.g.position.distanceTo(camera.position));
  const pickFrom = cands.slice(0, 6); if (pickFrom.length) show(pickFrom[Math.floor(Math.random() * pickFrom.length)].L);
}
document.getElementById("read").addEventListener("click", readNext);
document.getElementById("next").addEventListener("click", readNext);
document.getElementById("close").addEventListener("click", hide);
addEventListener("keydown", (e) => { if (e.key === "Escape" && focus) hide(); });
reportBtn.addEventListener("click", async () => {
  if (!focus) return;
  const L = focus; reportBtn.disabled = true;
  await wishes.report(L.wish.id);
  reportBtn.textContent = "Reported";
  pool = pool.filter((w) => w !== L.wish);
  L.gone = true; setTimeout(hide, 700);
});

let down = null, mx = 0, my = 0, hovered = null;
canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener("pointerup", (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
  const L = pick(e.clientX, e.clientY); if (L) show(L); else if (focus) hide();
});
addEventListener("pointermove", (e) => {
  mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
  if (e.target === canvas) { hovered = pick(e.clientX, e.clientY); canvas.style.cursor = hovered ? "pointer" : ""; }
});

// ---------------------------------------------------------------- writing
const form = document.getElementById("wish"), input = document.getElementById("text"), light = document.getElementById("light");
let noteTimer = 0;
function say(t, ms = 2800) { note.textContent = t; note.classList.add("show"); clearTimeout(noteTimer); noteTimer = setTimeout(() => note.classList.remove("show"), ms); }
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = input.value.trim(); if (!text) return;
  light.disabled = true;
  const res = await wishes.send(text);
  light.disabled = false;
  if (res.error) { say(res.error, 4000); return; }
  input.value = "";
  const L = makeLantern(res.wish, { pos: new THREE.Vector3(CAM.x + 0.2, 1.0, CAM.z - 7.5), lit: 0, mine: true });
  L.g.rotation.y = Math.PI; L.spin = 0.05; L.launch = 0;
  say("Lit. Let it go.");
  if (wishes.shared) { count.textContent = `${((wishes.load.total || 0)).toLocaleString()} wishes on the river`; }
});

async function poll() {
  const got = await wishes.fresh().catch(() => []);
  for (const w of got) { if (!pool.some((p) => p.id === w.id)) { pool.unshift(w); releaseFar(w); } }
  if (wishes.shared && wishes.load.total) count.textContent = `${wishes.load.total.toLocaleString()} wishes on the river`;
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let time = 0;
const look = new THREE.Vector3(CAM.x, 5.2, -40), lookTo = new THREE.Vector3();
function frame() {
  const dt = Math.min(0.05, clock.getDelta()); time += dt;

  // the camera breathes with the pointer and leans toward a lantern being read
  lookTo.set(CAM.x + mx * 3, 5.2 - my * 1.2, -40);
  if (focus) { v3.copy(focus.g.position).sub(camera.position).normalize().multiplyScalar(52).add(camera.position); lookTo.lerp(v3, 0.45); }
  look.lerp(lookTo, 1 - Math.exp(-dt * 2));
  camera.position.x += (CAM.x + mx * 0.6 - camera.position.x) * (1 - Math.exp(-dt * 2));
  camera.position.y += (CAM.y - my * 0.2 - camera.position.y) * (1 - Math.exp(-dt * 2));
  camera.lookAt(look);
  const fov = focus ? baseFov * 0.86 : baseFov;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 2)); camera.updateProjectionMatrix(); }

  for (let i = lanterns.length - 1; i >= 0; i--) {
    const L = lanterns[i], p = L.g.position; L.age += dt;
    if (L.launch !== undefined) {
      // a new one: the wick catches, the paper fills, it lifts and finds the wind
      L.launch += dt;
      L.lit = Math.min(1, Math.max(0, (L.launch - 0.3) / 1.6)) ** 1.5;
      const k = Math.max(0, L.launch - 2.6);
      L.vel.y = Math.min(0.5, k * 0.22);
      L.vel.z = -Math.min(0.9, k * 0.18);
      if (L.launch > 12) L.launch = undefined;
    }
    L.fade = Math.min(1, L.fade + dt * (L.mine ? 2 : 0.5));
    if (L.gone) L.fade = Math.max(0, L.fade - dt * 1.2 - 0.02);
    p.addScaledVector(L.vel, dt);
    // the breeze follows the river's bends
    p.x += ((riverX(p.z - 20) - riverX(p.z)) * 0.02 + Math.sin(time * 0.3 + L.phase) * 0.05) * dt * -L.vel.z * 4;
    L.g.rotation.y += L.spin * dt;
    L.g.rotation.z = Math.sin(time * 0.7 + L.phase) * 0.04; L.g.rotation.x = Math.sin(time * 0.53 + L.phase * 2) * 0.035;
    const far = Math.max(0, Math.min(1, (-p.z - 250) / 60)), high = Math.max(0, Math.min(1, (p.y - 40) / 12));
    const vis = L.fade * (1 - far) * (1 - high);
    L.hover += (((L === hovered || L === focus) ? 1 : 0) - L.hover) * (1 - Math.exp(-dt * 6));
    const u = L.mat.uniforms; u.uTime.value = time; u.uLit.value = L.lit; u.uFade.value = vis; u.uHover.value = L.hover;
    const fl = L.lit * (0.9 + 0.1 * Math.sin(time * 17 + L.phase * 5));
    L.flame.material.color.copy(flameCol).multiplyScalar(6 * fl); L.flame.material.opacity = vis;
    L.cellMat.color.copy(flameCol).multiplyScalar(3 * fl);
    L.hoopMat.color.setRGB(0.5 * fl, 0.16 * fl, 0.04 * fl);
    L.halo.material.opacity = vis * L.lit * (0.2 + L.hover * 0.2); L.halo.scale.setScalar(2.2 + L.hover * 0.8);
    if (vis <= 0.001 && (far >= 1 || high >= 1 || L.gone)) {
      if (focus === L) hide();
      removeLantern(L);
      if (!L.mine && lanterns.filter((x) => !x.mine).length < POP) releaseFar(nextWish());
    }
  }
  for (const m of mists) m.material.uniforms.uTime.value = time;
  sky.position.copy(camera.position);
  sky.material.uniforms.uTime.value = time;
  water.material.uniforms.uTime.value = time;
  grade.uniforms.uTime.value = time % 10;
  composer.render(dt);
  requestAnimationFrame(frame);
}

async function start() {
  await document.fonts.load('56px "Bellefair"');
  try { pool = await wishes.load(80); } catch { pool = []; }
  for (let i = 0; i < POP; i++) placeSky(nextWish()).fade = 1;
  if (wishes.shared) { count.textContent = `${(wishes.load.total || pool.length).toLocaleString()} wishes on the river`; setInterval(poll, 20000); }
  requestAnimationFrame(frame);
}
start();

// for the recorder: open the nearest lantern that sits near a point on screen
window.__readAt = (x, y) => { const L = pick(x * innerWidth, y * innerHeight); if (L) show(L); };
