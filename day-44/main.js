// Wallpaper Melt: a lock screen whose wallpaper melts like wax into the next.
// Four wallpapers are painted in one fragment shader. Pulling the clock down
// drives uProg: the current wallpaper sags, drips and slides off the bottom,
// revealing the next one, while the clock stretches and reflows into the
// next wallpaper's width and weight on Anybody's variable axes.

const phone = document.getElementById("phone");
const canvas = document.getElementById("wall");
const clock = document.getElementById("clock");
const timeEl = document.getElementById("time");
const dateEl = document.getElementById("date");
const hint = document.getElementById("hint");
const meltBtn = document.getElementById("melt");

// Clock style per wallpaper: width axis, weight and ink.
const STATES = [
  { wdth: 50, wght: 800, fg: [200, 245, 60], chip: [29, 12, 34] },   // lava: lime on aubergine
  { wdth: 150, wght: 340, fg: [59, 26, 63], chip: [239, 234, 225] },     // pearl arcs: aubergine
  { wdth: 105, wght: 900, fg: [42, 16, 46], chip: [200, 245, 60] },     // lime ribbons: deep aubergine
  { wdth: 72, wght: 480, fg: [239, 234, 225], chip: [29, 12, 34] },  // dusk orb: pearl
];
const N = STATES.length;
const FIT = 0.8; // clock text width as a share of the phone width

/* ---------- WebGL ---------- */
const gl = canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: true });

const VERT = `attribute vec2 p; varying vec2 vUv;
void main(){ vUv = p * 0.5 + 0.5; vUv.y = 1.0 - vUv.y; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `precision highp float;
varying vec2 vUv;
uniform float uTime, uProg, uAspect;
uniform int uFrom, uTo;

const vec3 AUB_D = vec3(0.114, 0.047, 0.133);
const vec3 AUB   = vec3(0.231, 0.102, 0.247);
const vec3 PLUM  = vec3(0.420, 0.220, 0.420);
const vec3 LIME  = vec3(0.784, 0.961, 0.235);
const vec3 PEARL = vec3(0.937, 0.918, 0.882);
const vec3 LILAC = vec3(0.780, 0.725, 0.820);

float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(h1(i), h1(i+1.0), f); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }

// p: x 0..1, y 0..aspect (top down)
vec3 lava(vec2 p, float t){
  float f = 0.0;
  for (int i = 0; i < 6; i++){
    float fi = float(i);
    vec2 c = vec2(0.5 + 0.4 * sin(t * (0.13 + fi*0.031) + fi*2.1),
                  uAspect * (0.72 + 0.22 * sin(t * (0.09 + fi*0.023) + fi*1.3)));
    float r = 0.15 + 0.05 * h1(fi + 3.0);
    vec2 d = p - c;
    f += r * r / dot(d, d);
  }
  vec3 col = mix(AUB_D, AUB, smoothstep(0.0, uAspect, p.y));
  float body = smoothstep(0.95, 1.05, f);
  col = mix(col, PLUM, smoothstep(0.45, 0.95, f) * 0.6);
  col = mix(col, LIME, body);
  // soft highlight inside the blobs
  col = mix(col, vec3(0.93, 1.0, 0.72), smoothstep(2.4, 4.5, f) * 0.6);
  return col;
}

vec3 arcs(vec2 p, float t){
  vec2 c = vec2(-0.05, uAspect * 1.02);
  float d = length(p - c);
  float ring = d * 6.0 - t * 0.2;
  float band = fract(ring);
  float w = 0.25 + 0.2 * sin(floor(ring) * 1.7);
  vec3 col = PEARL;
  float reach = 1.0 - smoothstep(1.22, 1.24, d);
  col = mix(col, AUB, smoothstep(w, w + 0.02, band) * (1.0 - smoothstep(0.96, 0.98, band)) * reach);
  vec2 sp = vec2(0.7, uAspect * 0.52 + 0.015 * sin(t * 0.5));
  float sun = 1.0 - smoothstep(0.17, 0.175, length(p - sp));
  col = mix(col, LIME, sun);
  return col;
}

vec3 ribbons(vec2 p, float t){
  float top = uAspect * 0.42;
  float y = (p.y - top) * 5.0;
  float wv = sin(p.x * 6.0 + t * 0.6 + floor(y) * 1.3) * 0.18 + sin(p.x * 13.0 - t * 0.4) * 0.05;
  float b = fract(y + wv);
  vec3 col = LIME;
  col = mix(col, AUB, smoothstep(0.48, 0.5, b) * (1.0 - smoothstep(0.9, 0.92, b)));
  col = mix(col, PEARL, smoothstep(0.42, 0.44, b) * (1.0 - smoothstep(0.47, 0.49, b)));
  return mix(LIME, col, step(0.0, y + wv - 0.5));
}

vec3 dusk(vec2 p, float t){
  float g = p.y / uAspect;
  vec3 col = mix(AUB_D, PLUM, smoothstep(0.0, 0.78, g));
  col = mix(col, LILAC, smoothstep(0.55, 0.8, g) * 0.6);
  vec2 oc = vec2(0.5, uAspect * 0.66);
  float r = length(p - oc);
  float orb = 1.0 - smoothstep(0.30, 0.305, r);
  vec3 oCol = mix(PEARL, LILAC, smoothstep(0.0, 0.3, length(p - oc - vec2(-0.08, -0.1))));
  col = mix(col, oCol, orb);
  float hz = uAspect * 0.78;
  col = mix(col, AUB_D, step(hz, p.y));
  float shimmer = step(hz, p.y) * smoothstep(0.55, 0.9, n2(vec2(p.x * 14.0, p.y * 60.0 - t * 0.6)))
                * (1.0 - smoothstep(0.0, 0.3, abs(p.x - 0.5))) * (1.0 - smoothstep(hz, hz + 0.35, p.y));
  col = mix(col, LIME, shimmer * 0.9);
  col += (h2(p * 900.0 + t) - 0.5) * 0.04;
  return col;
}

vec3 wall(int i, vec2 p, float t){
  if (i == 0) return lava(p, t);
  if (i == 1) return arcs(p, t);
  if (i == 2) return ribbons(p, t);
  return dusk(p, t);
}

void main(){
  float t = uTime;
  vec2 uv = vUv;
  float pr = uProg;
  // smooth base front of the melt, gently wavy
  float base = pr * 1.25 - 0.12 + 0.03 * sin(uv.x * 7.0 + t * 0.8) * pr;
  // rounded drips: one per cell, random width and length
  float drip = 0.0;
  for (int k = -1; k <= 1; k++){
    float cell = floor(uv.x * 8.0) + float(k);
    float cx = (cell + 0.25 + 0.5 * h1(cell + 11.0)) / 8.0;
    float w = (0.25 + 0.3 * h1(cell + 5.0)) / 8.0;
    float len = (0.05 + 0.22 * h1(cell + 23.0)) * smoothstep(0.0, 0.6, pr);
    float q = (uv.x - cx) / w;
    drip = max(drip, len * sqrt(max(0.0, 1.0 - q * q)));
  }
  float front = base + drip;
  float d = uv.y - front; // > 0: still covered by the old wallpaper

  vec2 pTo = vec2(uv.x, uv.y * uAspect);
  vec3 col;
  if (pr <= 0.0) {
    col = wall(uFrom, pTo, t);
  } else if (d < 0.0) {
    // fresh wallpaper, shaded right under the wax
    col = wall(uTo, pTo, t) * (1.0 - 0.4 * exp(d * 30.0));
  } else {
    // the old wallpaper slides down and stretches, most near its lip
    float sl = max(base, 0.0);
    float y0 = uv.y - sl * (0.55 + 0.45 * exp(-d * 6.0));
    // inside a drip, keep sampling the colour at the lip so it streaks downward
    float inDrip = smoothstep(0.0, 0.02, uv.y - base) * step(0.0, drip - 0.001);
    vec2 src = vec2(uv.x, mix(y0, uv.y - sl - drip * 0.85, inDrip * smoothstep(0.0, 0.05, drip)) * uAspect);
    col = wall(uFrom, src, t);
    // waxy lip: soft highlight on the rounded edge and a shadow tucked under it
    float lip = exp(-d * 70.0);
    float under = exp(-d * 18.0) - lip;
    float on = smoothstep(0.0, 0.06, pr);
    col = mix(col, PEARL, lip * 0.5 * on);
    col *= 1.0 - under * 0.18 * on;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
gl.linkProgram(prog);
gl.useProgram(prog);
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, "p");
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const U = {};
for (const n of ["uTime", "uProg", "uAspect", "uFrom", "uTo"]) U[n] = gl.getUniformLocation(prog, n);

let W = 0, H = 0;
function resize() {
  const r = phone.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  fitClock();
}

/* ---------- clock ---------- */
let cur = 0;          // wallpaper showing
let p = 0;            // melt progress 0..1 (1 = next wallpaper fully in)
let dragging = false, startY = 0, anim = null;
const unit = []; // text width per px of font-size for each state

function setVar(el, wdth, wght) {
  el.style.fontVariationSettings = `"wdth" ${wdth.toFixed(1)}, "wght" ${wght.toFixed(0)}`;
}
function fitClock() {
  const probe = timeEl;
  for (let i = 0; i < N; i++) {
    setVar(probe, STATES[i].wdth, STATES[i].wght);
    probe.style.fontSize = "100px";
    unit[i] = probe.getBoundingClientRect().width / 100;
  }
  probe.style.fontSize = "";
  probe.style.fontVariationSettings = "";
  paintClock();
}
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function paintClock() {
  const a = STATES[cur], b = STATES[(cur + 1) % N];
  const c = Math.min(1, Math.max(0, p));
  // reflow happens mostly in the second half of the melt
  const k = ease(Math.min(1, Math.max(0, (c - 0.25) / 0.75)));
  const wdth = lerp(a.wdth, b.wdth, k);
  const wght = lerp(a.wght, b.wght, k);
  const u = lerp(unit[cur] || 1, unit[(cur + 1) % N] || 1, k);
  const size = (W * FIT) / u;
  setVar(timeEl, wdth, wght);
  timeEl.style.fontSize = size.toFixed(2) + "px";
  // wax stretch: the clock sags with the pull, then springs back as it settles
  const sag = Math.sin(Math.min(1, c) * Math.PI);
  clock.style.transform = `translateY(${(sag * H * 0.06).toFixed(1)}px) scale(${(1 - sag * 0.06).toFixed(3)}, ${(1 + sag * 0.28).toFixed(3)})`;
  const ki = ease(Math.min(1, Math.max(0, (c - 0.35) / 0.5)));
  const ink = a.fg.map((v, i) => Math.round(lerp(v, b.fg[i], ki)));
  const chip = a.chip.map((v, i) => Math.round(lerp(v, b.chip[i], ki)));
  phone.style.setProperty("--fg", `rgb(${ink.join(",")})`);
  phone.style.setProperty("--chip", `rgba(${chip.join(",")},0.82)`);
}

function tickTime() {
  const d = new Date();
  timeEl.textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  dateEl.textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

function settle(to, dur) {
  if (anim) cancelAnimationFrame(anim.raf);
  const from = p, t0 = performance.now();
  meltBtn.disabled = true;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    p = lerp(from, to, to > from ? 1 - Math.pow(1 - t, 2.2) : ease(t));
    if (t < 1) { anim.raf = requestAnimationFrame(step); return; }
    anim = null;
    if (to >= 1) { cur = (cur + 1) % N; p = 0; }
    else p = 0;
    meltBtn.disabled = false;
    paintClock();
  };
  anim = { raf: requestAnimationFrame(step) };
}

clock.addEventListener("pointerdown", (e) => {
  if (anim) return;
  dragging = true; startY = e.clientY;
  clock.setPointerCapture(e.pointerId);
  clock.classList.add("drag");
  hint.style.opacity = "0";
});
clock.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dy = Math.max(0, e.clientY - startY);
  p = Math.min(1.08, dy / (H * 0.55));
});
const release = () => {
  if (!dragging) return;
  dragging = false;
  clock.classList.remove("drag");
  if (p > 0.32) settle(1.0, 900 * (1.2 - Math.min(1, p) * 0.6));
  else settle(0, 450);
};
clock.addEventListener("pointerup", release);
clock.addEventListener("pointercancel", release);
clock.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") { e.preventDefault(); if (!anim) settle(1.0, 1500); }
});
meltBtn.addEventListener("click", () => { if (!anim && !dragging) { hint.style.opacity = "0"; settle(1.0, 1600); } });

/* ---------- loop ---------- */
const t0 = performance.now();
function frame(now) {
  const t = (now - t0) / 1000;
  gl.uniform1f(U.uTime, t);
  gl.uniform1f(U.uProg, Math.max(0, p));
  gl.uniform1f(U.uAspect, H / W);
  gl.uniform1i(U.uFrom, cur);
  gl.uniform1i(U.uTo, (cur + 1) % N);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  paintClock();
  requestAnimationFrame(frame);
}

tickTime();
setInterval(tickTime, 1000);
document.fonts.ready.then(() => {
  resize();
  new ResizeObserver(resize).observe(phone);
  requestAnimationFrame(frame);
});
