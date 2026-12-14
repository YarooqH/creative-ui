// Press Studies: six buttons, each with its own physical press.
// One rAF loop drives the springs and particles; each study keeps its own state.

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIn = (t) => t * t * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DPR = Math.min(window.devicePixelRatio || 1, 2);

function fitCanvas(c) {
  const r = c.getBoundingClientRect();
  c.width = Math.round(r.width * DPR);
  c.height = Math.round(r.height * DPR);
  const g = c.getContext("2d");
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { g, w: r.width, h: r.height };
}

/* ---------- 1. Jelly: an underdamped squash spring ---------- */
const jelly = (() => {
  const el = $("jelly");
  let s = 0, v = 0, target = 0;
  const press = () => { target = 0.26; };
  const release = () => { if (target === 0) return; target = 0; v -= 5.5; };
  el.addEventListener("pointerdown", (e) => { el.setPointerCapture(e.pointerId); press(); });
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); press(); } });
  el.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") release(); });
  return (dt) => {
    const k = target ? 700 : 260, c = target ? 26 : 5.2;
    v += (-(s - target) * k - v * c) * dt;
    s += v * dt;
    const sy = 1 - s, sx = 1 + s * 0.75;
    const r = 30 + s * 40;
    el.style.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    el.style.borderRadius = `${(r * 1.2).toFixed(1)}px ${(r * 1.2).toFixed(1)}px ${r.toFixed(1)}px ${r.toFixed(1)}px`;
  };
})();

/* ---------- 2. Magnet: leans toward the pointer, filings trace its field ---------- */
const magnet = (() => {
  const card = $("c-magnet"), el = $("magnet"), cv = $("filings");
  let C, ox = 0, oy = 0, tx = 0, ty = 0, sc = 1, scv = 0;
  let pts = [];
  function layout() {
    C = fitCanvas(cv);
    pts = [];
    const sp = 22;
    for (let y = sp / 2; y < C.h - 40; y += sp)
      for (let x = sp / 2; x < C.w; x += sp)
        pts.push({ x: x + ((y / sp) % 2) * sp * 0.5, y, dx: 0, dy: 0, vx: 0, vy: 0 });
  }
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + (r.height - 56) / 2;
    tx = clamp((e.clientX - cx) * 0.24, -54, 54);
    ty = clamp((e.clientY - cy) * 0.24, -40, 40);
  });
  card.addEventListener("pointerleave", () => { tx = 0; ty = 0; });
  el.addEventListener("click", () => {
    scv -= 3.2;
    const b = el.getBoundingClientRect(), r = card.getBoundingClientRect();
    const bx = b.left - r.left + b.width / 2, by = b.top - r.top + b.height / 2;
    for (const p of pts) {
      const dx = bx - p.x, dy = by - p.y, d = Math.hypot(dx, dy) || 1;
      const f = 260 * Math.exp(-d / 90);
      p.vx += (dx / d) * f; p.vy += (dy / d) * f;
    }
  });
  const step = (dt) => {
    if (!C) return;
    ox += (tx - ox) * Math.min(1, dt * 7);
    oy += (ty - oy) * Math.min(1, dt * 7);
    scv += (-(sc - 1) * 300 - scv * 12) * dt; sc += scv * dt;
    el.style.transform = `translate(${ox.toFixed(2)}px, ${oy.toFixed(2)}px) rotate(${(ox * 0.12).toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    const b = el.getBoundingClientRect(), r = card.getBoundingClientRect();
    const cx = b.left - r.left + b.width / 2, cy = b.top - r.top + b.height / 2;
    const half = b.width / 2 - 8;
    const poles = [[cx - half, cy, 1], [cx + half, cy, -1]];
    const g = C.g;
    g.clearRect(0, 0, C.w, C.h);
    g.lineCap = "round";
    g.lineWidth = 2;
    for (const p of pts) {
      p.vx += (-p.dx * 90 - p.vx * 9) * dt; p.vy += (-p.dy * 90 - p.vy * 9) * dt;
      p.dx += p.vx * dt; p.dy += p.vy * dt;
      const x = p.x + p.dx, y = p.y + p.dy;
      let bx = 0, by = 0;
      for (const [px, py, q] of poles) {
        const rx = x - px, ry = y - py, d2 = rx * rx + ry * ry + 60, d3 = d2 * Math.sqrt(d2);
        bx += (q * rx) / d3; by += (q * ry) / d3;
      }
      const m = Math.hypot(bx, by);
      const a = clamp(Math.log10(m * 1e5 + 1) / 2.2, 0.12, 0.85);
      const L = 4 + a * 5;
      const ux = bx / (m || 1), uy = by / (m || 1);
      g.strokeStyle = `rgba(15, 74, 48, ${a.toFixed(3)})`;
      g.beginPath();
      g.moveTo(x - ux * L, y - uy * L);
      g.lineTo(x + ux * L, y + uy * L);
      g.stroke();
    }
  };
  return { step, layout };
})();

/* ---------- 3. Coin drop: the coin turns edge-on and slips into the slot ---------- */
(() => {
  const coin = $("coin"), slot = $("slot"), out = $("coins");
  let n = 0, busy = false;
  slot.addEventListener("click", () => {
    if (busy) return;
    busy = true;
    const dur = 950;
    const a = coin.animate([
      { transform: "translate(0, -150px) rotate(-14deg) scaleX(1)", opacity: 1, easing: "cubic-bezier(.55,0,1,.45)" },
      { transform: "translate(0, -58px) rotate(0deg) scaleX(1)", opacity: 1, offset: 0.55, easing: "ease-out" },
      { transform: "translate(0, -64px) rotate(0deg) scaleX(0.16)", opacity: 1, offset: 0.72, easing: "ease-in" },
      { transform: "translate(0, 6px) rotate(0deg) scaleX(0.16)", opacity: 1, offset: 1 },
    ], { duration: dur, fill: "forwards" });
    setTimeout(() => { slot.classList.add("down"); }, dur * 0.86);
    a.onfinish = () => {
      coin.style.opacity = 0;
      a.cancel();
      n++;
      out.textContent = n === 1 ? "One coin in" : `${n} coins in`;
      setTimeout(() => { slot.classList.remove("down"); busy = false; }, 150);
    };
  });
})();

/* ---------- 4. Rubber stamp: a real impression with grain and a drying pad ---------- */
(() => {
  const card = $("c-stamp"), btn = $("stamp"), stamper = $("stamper"), cv = $("ink"), left = $("inkLeft");
  const paper = cv.parentElement;
  let C = null, ink = 1, busy = false, count = 0;
  const layout = () => { C = fitCanvas(cv); };
  layout();
  window.addEventListener("resize", layout);
  const off = document.createElement("canvas");
  off.width = 300; off.height = 120;
  function impress(x, y) {
    const o = off.getContext("2d");
    o.clearRect(0, 0, 300, 120);
    o.fillStyle = "#c8231a";
    o.strokeStyle = "#c8231a";
    o.lineWidth = 7;
    o.beginPath(); o.roundRect(30, 18, 240, 84, 12); o.stroke();
    o.font = '400 40px "Bungee"';
    o.textAlign = "center"; o.textBaseline = "middle";
    o.fillText("PRESSED", 150, 62);
    // grain: bare specks and a dry edge where the pad ran thin
    o.globalCompositeOperation = "destination-out";
    const specks = 260 + (1 - ink) * 900;
    for (let i = 0; i < specks; i++) {
      const sx = 30 + Math.random() * 240, sy = 18 + Math.random() * 84;
      o.globalAlpha = 0.4 + Math.random() * 0.6;
      o.beginPath(); o.arc(sx, sy, 0.6 + Math.random() * 2.2, 0, 7); o.fill();
    }
    const side = Math.random() < 0.5 ? 0 : 1;
    const grad = o.createLinearGradient(side ? 300 : 0, 0, side ? 160 : 140, 0);
    grad.addColorStop(0, `rgba(0,0,0,${(0.2 + (1 - ink) * 0.7).toFixed(2)})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    o.globalAlpha = 1; o.fillStyle = grad; o.fillRect(0, 0, 300, 120);
    o.globalCompositeOperation = "source-over";
    const g = C.g;
    g.save();
    g.translate(x, y);
    g.rotate((Math.random() - 0.5) * 0.4);
    g.globalAlpha = 0.35 + ink * 0.6;
    g.globalCompositeOperation = "multiply";
    g.drawImage(off, -60, -24, 120, 48);
    g.restore();
  }
  btn.addEventListener("click", () => {
    if (busy) return;
    busy = true;
    const pr = paper.getBoundingClientRect(), cr = card.getBoundingClientRect();
    const x = 66 + Math.random() * (pr.width - 132), y = 34 + Math.random() * (pr.height - 68);
    const px = pr.left - cr.left + x, py = pr.top - cr.top + y;
    stamper.style.left = `${px - 60}px`;
    stamper.style.top = `${py - 94 + 18}px`;
    const a = stamper.animate([
      { transform: "translateY(-120px) rotate(-6deg)", opacity: 0, easing: "ease-out" },
      { transform: "translateY(-70px) rotate(-2deg)", opacity: 1, offset: 0.3, easing: "cubic-bezier(.6,0,1,.6)" },
      { transform: "translateY(0) rotate(0) scaleY(1)", opacity: 1, offset: 0.48 },
      { transform: "translateY(3px) scale(1.03, 0.93)", opacity: 1, offset: 0.58, easing: "ease-out" },
      { transform: "translateY(-110px) rotate(4deg)", opacity: 0, offset: 1 },
    ], { duration: 900 });
    setTimeout(() => {
      impress(x, y);
      card.animate([{ transform: "translateY(0)" }, { transform: "translateY(2px)" }, { transform: "translateY(0)" }], { duration: 140 });
      count++;
      ink = Math.max(0.2, ink - 0.16);
      left.textContent = ink > 0.75 ? "Full ink pad" : ink > 0.4 ? "Ink running thin" : "Pad nearly dry";
    }, 900 * 0.5);
    a.onfinish = () => {
      busy = false;
      if (ink <= 0.2) { ink = 1; left.textContent = "Re-inked"; }
    };
  });
})();

/* ---------- 5. Zipper: the teeth part tooth by tooth behind the pull ---------- */
const zipper = (() => {
  const zip = $("zip"), top = $("zTop"), bot = $("zBot"), pull = $("zPull");
  const lining = zip.querySelector(".lining");
  const N = 20;
  for (let i = 0; i < N; i++) { top.append(document.createElement("b")); bot.append(document.createElement("b")); }
  const T = [...top.children], B = [...bot.children];
  let u = 0, from = 0, to = 0, t0 = 0, dur = 1;
  zip.addEventListener("click", () => {
    from = u; to = to ? 0 : 1; t0 = performance.now(); dur = 1100;
    zip.setAttribute("aria-pressed", String(!!to));
    zip.setAttribute("aria-label", to ? "Zip" : "Unzip");
  });
  return (dt, now) => {
    const k = clamp((now - t0) / dur, 0, 1);
    const prev = u;
    u = lerp(from, to, easeIO(k));
    const W = zip.clientWidth;
    const x = 6 + u * (W - 12);
    const speed = (u - prev) / Math.max(dt, 1e-3);
    pull.style.transform = `translateX(${x.toFixed(1)}px) rotate(${clamp(-speed * 10, -18, 18).toFixed(1)}deg)`;
    const seg = W / N;
    for (let i = 0; i < N; i++) {
      const cx = (i + 0.5) * seg;
      const behind = x - cx;
      const gap = clamp(behind * 0.12, 0, 16);
      const rot = clamp(behind * 0.05, 0, 9);
      T[i].style.transform = `translateY(${(-gap).toFixed(2)}px) rotate(${(-rot).toFixed(2)}deg)`;
      B[i].style.transform = `translateY(${gap.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
    }
    lining.style.clipPath = `inset(0 ${Math.max(0, W - x).toFixed(1)}px 0 0 round 8px)`;
  };
})();

/* ---------- 6. Struck match: scrape, sparks, a flame that burns down ---------- */
const match = (() => {
  const card = $("c-match"), btn = $("strike"), m = $("match"), head = $("mhead"), stick = $("stick"), cv = $("flame");
  const strip = btn.querySelector("i");
  let C = null, state = "idle", t = 0, burn = 0;
  const parts = [];
  const IDLE = { x: 0, y: 0, r: -8 };
  let pose = { ...IDLE };
  const layout = () => { C = fitCanvas(cv); };

  const rel = (el) => {
    const r = el.getBoundingClientRect(), c = card.getBoundingClientRect();
    return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2, w: r.width, h: r.height };
  };
  // the head position for a pose, measured through the real transform
  function headAt(p) {
    m.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg)`;
    return rel(head);
  }
  function poseFor(target, r) {
    const h = headAt({ x: 0, y: 0, r });
    return { x: target.x - h.x, y: target.y - h.y, r };
  }
  let P = null;
  function plan() {
    const s = rel(strip);
    const a = { x: s.x - s.w / 2 + 10, y: s.y - 4 }, b = { x: s.x + s.w / 2 - 6, y: s.y - 4 };
    P = {
      lift: poseFor({ x: a.x - 10, y: a.y - 40 }, -64),
      a: poseFor(a, -64),
      b: poseFor(b, -64),
      up: { x: 44, y: -6, r: 4 },
    };
    m.style.transform = `translate(${pose.x}px, ${pose.y}px) rotate(${pose.r}deg)`;
  }
  const mix = (p, q, k) => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), r: lerp(p.r, q.r, k) });

  btn.addEventListener("click", () => {
    if (state !== "idle") return;
    plan();
    state = "strike"; t = 0;
  });

  function emit(kind, x, y) {
    if (kind === "spark") {
      const a = Math.PI * (1.05 + Math.random() * 0.8), s = 120 + Math.random() * 260;
      parts.push({ kind, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.25 + Math.random() * 0.3 });
    } else if (kind === "flame") {
      parts.push({ kind, x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 16, vy: -50 - Math.random() * 60, life: 0, max: 0.35 + Math.random() * 0.35, s: 7 + Math.random() * 6 });
    } else {
      parts.push({ kind, x: x + (Math.random() - 0.5) * 4, y, vx: (Math.random() - 0.5) * 10, vy: -26 - Math.random() * 20, life: 0, max: 1.6 + Math.random() * 1.0, s: 4 });
    }
  }

  return {
    layout,
    plan,
    step(dt) {
      if (!C) return;
      t += dt;
      const hp = rel(head);
      const tip = { x: hp.x, y: hp.y - 4 };
      let size = 0;
      if (state === "strike") {
        const D = 1.1;
        const k = t / D;
        if (k < 0.3) pose = mix(IDLE, P.lift, easeIO(k / 0.3));
        else if (k < 0.42) pose = mix(P.lift, P.a, easeIn((k - 0.3) / 0.12));
        else if (k < 0.78) {
          pose = mix(P.a, P.b, easeOut((k - 0.42) / 0.36));
          for (let i = 0; i < 5; i++) emit("spark", hp.x, hp.y + 6);
        } else {
          pose = mix(P.b, P.up, easeIO((k - 0.78) / 0.22));
          if (k - dt / D < 0.78) { for (let i = 0; i < 26; i++) emit("spark", hp.x, hp.y); head.style.background = "#2b1d12"; }
          size = (k - 0.78) / 0.22;
        }
        if (k >= 1) { state = "burn"; t = 0; }
      } else if (state === "burn") {
        const D = 5.2;
        burn = clamp(t / D, 0, 1);
        size = 1 - Math.pow(burn, 3) * 0.6;
        pose = { x: P.up.x + Math.sin(t * 1.3) * 1.5, y: P.up.y, r: P.up.r + Math.sin(t * 0.9) * 1.2 };
        stick.style.setProperty("--burn", `${(burn * 72).toFixed(1)}%`);
        if (t >= D) { state = "smoke"; t = 0; }
      } else if (state === "smoke") {
        if (Math.random() < dt * 22 && t < 1.4) emit("smoke", tip.x, tip.y);
        if (t > 2.0) {
          m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: "forwards" }).onfinish = (e) => {
            pose = { ...IDLE };
            m.style.transform = `translate(0px, 0px) rotate(${IDLE.r}deg)`;
            stick.style.setProperty("--burn", "0%");
            head.style.background = "";
            m.getAnimations().forEach((an) => an.cancel());
            m.animate([{ opacity: 0, transform: `translate(0px, -30px) rotate(${IDLE.r}deg)` }, { opacity: 1, transform: `translate(0px, 0px) rotate(${IDLE.r}deg)` }], { duration: 420, easing: "ease-out" }).onfinish = () => { state = "idle"; };
          };
          state = "reset";
        }
      }
      if (state !== "reset" && state !== "idle") m.style.transform = `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.r.toFixed(2)}deg)`;
      if (size > 0) { const n = Math.round(dt * 160 * size); for (let i = 0; i < n; i++) emit("flame", tip.x, tip.y + 2); }

      const g = C.g;
      g.clearRect(0, 0, C.w, C.h);
      if (size > 0) {
        const gl = g.createRadialGradient(tip.x, tip.y - 10, 0, tip.x, tip.y - 10, 90 * size);
        gl.addColorStop(0, "rgba(255, 196, 90, 0.35)");
        gl.addColorStop(1, "rgba(255, 196, 90, 0)");
        g.fillStyle = gl; g.fillRect(0, 0, C.w, C.h);
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        if (p.life > p.max) { parts.splice(i, 1); continue; }
        const k = p.life / p.max;
        if (p.kind === "spark") {
          p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          g.strokeStyle = `rgba(255, ${Math.round(220 - k * 120)}, 80, ${(1 - k).toFixed(3)})`;
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); g.stroke();
        } else if (p.kind === "flame") {
          p.x += p.vx * dt + Math.sin((p.life + p.y) * 9) * 0.3; p.y += p.vy * dt;
          const r = p.s * (1 - k * 0.8) * (0.6 + size * 0.4);
          const col = k < 0.25 ? [255, 246, 200] : k < 0.55 ? [255, 176, 52] : [214, 54, 26];
          g.fillStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${((1 - k) * 0.85).toFixed(3)})`;
          g.beginPath(); g.ellipse(p.x, p.y, r * 0.8, r * 1.3, 0, 0, 7); g.fill();
        } else {
          p.x += p.vx * dt + Math.sin(p.life * 3 + p.max * 9) * 0.4; p.y += p.vy * dt; p.s += dt * 14;
          g.fillStyle = `rgba(74, 90, 80, ${((1 - k) * 0.22).toFixed(3)})`;
          g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.fill();
        }
      }
    },
  };
})();

/* ---------- loop ---------- */
function layoutAll() { magnet.layout(); match.layout(); }
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  jelly(dt);
  magnet.step(dt);
  zipper(dt, now);
  match.step(dt);
  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => {
  layoutAll();
  window.addEventListener("resize", layoutAll);
  requestAnimationFrame(frame);
});
