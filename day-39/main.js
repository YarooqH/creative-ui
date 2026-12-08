// Living Empty States: three empty screens, each a small looping scene drawn in
// a 400×300 unit space. Every scene has a character that idles on its own and
// turns its attention to the cursor once it comes close.

const C = { mint: "#ddf2e5", cobalt: "#1d3fbf", ink: "#142a7a", tangerine: "#f5831f", white: "#ffffff" };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

const pointer = { x: -9999, y: -9999 };
addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
addEventListener("pointerdown", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
document.addEventListener("pointerleave", () => { pointer.x = pointer.y = -9999; });

/* ---------- shared bits ---------- */

// Eyes that look toward (lx, ly) and blink now and then.
function eyes(g, x, y, gap, r, lx, ly, t, seed, onDark = false) {
  const blinkPhase = (t * 0.27 + seed) % 1;
  const lid = blinkPhase > 0.965 ? Math.sin(((blinkPhase - 0.965) / 0.035) * Math.PI) : 0;
  for (const s of [-1, 1]) {
    const ex = x + (s * gap) / 2;
    const dx = lx - ex, dy = ly - y;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(r * 0.42, d * 0.08);
    g.save();
    g.translate(ex, y);
    g.scale(1, 1 - lid * 0.9);
    g.fillStyle = onDark ? C.white : C.white;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    if (!onDark) { g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); }
    g.fillStyle = C.ink;
    g.beginPath(); g.arc((dx / d) * k, (dy / d) * k, r * 0.5, 0, TAU); g.fill();
    g.fillStyle = C.white;
    g.beginPath(); g.arc((dx / d) * k - r * 0.15, (dy / d) * k - r * 0.18, r * 0.14, 0, TAU); g.fill();
    g.restore();
  }
}

function shadow(g, x, y, w, a = 0.12) {
  g.fillStyle = `rgba(20,42,122,${a})`;
  g.beginPath(); g.ellipse(x, y, w, w * 0.16, 0, 0, TAU); g.fill();
}

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/* ---------- scene: no messages ---------- */

function inboxScene() {
  const plane = { x: 60, y: 80, vx: 60, vy: 0, hidden: 0 };
  const trail = [];
  let flag = 0, wobble = 0, dive = 0;
  return {
    act(now) { if (!dive && !plane.hidden) dive = now; },
    draw(g, t, dt, p, att, now) {
      // where the plane wants to be
      let tx = 200 + 150 * Math.sin(t * 0.8), ty = 92 + 46 * Math.sin(t * 1.6);
      if (att > 0.05) {
        const a = t * 2.6;
        tx = lerp(tx, p.x + Math.cos(a) * 46, att);
        ty = lerp(ty, p.y + Math.sin(a) * 30, att);
      }
      if (dive) { tx = 200; ty = 146; }
      const k = dive ? 10 : 4.5;
      plane.vx += ((tx - plane.x) * k - plane.vx * 2.2) * dt;
      plane.vy += ((ty - plane.y) * k - plane.vy * 2.2) * dt;
      plane.x += plane.vx * dt; plane.y += plane.vy * dt;
      if (dive && Math.hypot(plane.x - 200, plane.y - 146) < 10) {
        dive = 0; plane.hidden = 1.3; wobble = 1;
      }
      if (plane.hidden > 0) {
        plane.hidden -= dt;
        if (plane.hidden <= 0) { plane.x = 200; plane.y = 146; plane.vx = -40; plane.vy = -260; }
      }
      wobble = Math.max(0, wobble - dt * 1.2);
      const flagUp = plane.hidden > 0 || wobble > 0 ? 1 : att;
      flag = lerp(flag, flagUp, 1 - Math.exp(-dt * 6));

      // trail
      if (plane.hidden <= 0) trail.push({ x: plane.x, y: plane.y });
      if (trail.length > 40 || (plane.hidden > 0 && trail.length)) trail.shift();
      trail.forEach((q, i) => {
        if (i % 3) return;
        g.fillStyle = `rgba(245,131,31,${(i / trail.length) * 0.55})`;
        g.beginPath(); g.arc(q.x, q.y, 2.2, 0, TAU); g.fill();
      });

      // mailbox
      shadow(g, 200, 268, 70);
      g.fillStyle = C.ink;
      rrect(g, 193, 180, 14, 88, 3); g.fill();
      const sq = Math.sin(wobble * 18) * wobble * 0.08;
      g.save();
      g.translate(200, 185);
      g.scale(1 + sq, 1 - sq);
      g.translate(-200, -185);
      g.fillStyle = C.cobalt;
      g.beginPath();
      g.moveTo(138, 185); g.lineTo(138, 135);
      g.arc(170, 135, 32, Math.PI, Math.PI * 1.5);
      g.lineTo(230, 103);
      g.arc(230, 135, 32, Math.PI * 1.5, 0);
      g.lineTo(262, 185); g.closePath(); g.fill();
      // slot
      g.fillStyle = C.ink;
      rrect(g, 178, 160, 44, 7, 3.5); g.fill();
      // flag
      g.save();
      g.translate(258, 168);
      g.rotate(lerp(0, -Math.PI / 2, flag));
      g.fillStyle = C.tangerine;
      rrect(g, -3, -3, 50, 6, 3); g.fill();
      rrect(g, 34, -3, 18, 22, 3); g.fill();
      g.restore();
      const look = att > 0.05 ? p : plane;
      eyes(g, 200, 136, 32, 11, look.x, look.y, t, 0.1);
      g.restore();

      // plane
      if (plane.hidden <= 0) {
        g.save();
        g.translate(plane.x, plane.y);
        g.rotate(Math.atan2(plane.vy, plane.vx));
        g.fillStyle = C.tangerine;
        g.beginPath(); g.moveTo(18, 0); g.lineTo(-14, -11); g.lineTo(-7, 0); g.lineTo(-14, 11); g.closePath(); g.fill();
        g.fillStyle = "#c9610c";
        g.beginPath(); g.moveTo(18, 0); g.lineTo(-7, 0); g.lineTo(-11, 5); g.closePath(); g.fill();
        g.restore();
      }
    },
  };
}

/* ---------- scene: no results ---------- */

function searchScene() {
  const lens = { x: 200, y: 150, vx: 0, vy: 0 };
  let shake = 0, pop = 0;
  const tiles = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) tiles.push({ x: 52 + c * 78, y: 72 + r * 90, w: 64, h: 70 });
  const drawTiles = (g, t) => {
    tiles.forEach((tl, i) => {
      const s = 1 + Math.max(0, Math.sin(clamp(pop * 3 - i * 0.18, 0, 1) * Math.PI)) * 0.12;
      g.save();
      g.translate(tl.x + tl.w / 2, tl.y + tl.h / 2);
      g.scale(s, s);
      g.setLineDash([5, 5]);
      g.lineDashOffset = -t * 10;
      g.strokeStyle = "rgba(29,63,191,0.45)";
      g.lineWidth = 2;
      rrect(g, -tl.w / 2, -tl.h / 2, tl.w, tl.h, 10); g.stroke();
      g.setLineDash([]);
      g.restore();
    });
  };
  return {
    act() { shake = 1; pop = 0.001; },
    draw(g, t, dt, p, att) {
      let tx = 200 + 128 * Math.sin(t * 0.55), ty = 150 + 42 * Math.sin(t * 1.1 + 0.6);
      if (att > 0.05) { tx = lerp(tx, p.x - 18, att); ty = lerp(ty, p.y - 18, att); }
      lens.vx += ((tx - lens.x) * 6 - lens.vx * 3.4) * dt;
      lens.vy += ((ty - lens.y) * 6 - lens.vy * 3.4) * dt;
      lens.x += lens.vx * dt; lens.y += lens.vy * dt;
      shake = Math.max(0, shake - dt * 1.4);
      if (pop) pop = pop + dt > 1.4 ? 0 : pop + dt;
      const lx = lens.x + Math.sin(t * 38) * 9 * shake, ly = lens.y;

      drawTiles(g, t);
      shadow(g, lx + 10, 270, 46, 0.1);

      // magnified view inside the lens
      const R = 42;
      g.save();
      g.beginPath(); g.arc(lx, ly, R, 0, TAU); g.clip();
      g.fillStyle = "#eefaf2"; g.fillRect(lx - R, ly - R, R * 2, R * 2);
      g.translate(lx, ly); g.scale(1.6, 1.6); g.translate(-lx, -ly);
      drawTiles(g, t);
      const under = tiles.find((tl) => lx > tl.x && lx < tl.x + tl.w && ly > tl.y && ly < tl.y + tl.h);
      if (under) {
        g.fillStyle = C.tangerine;
        g.font = "700 30px Gabarito";
        g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText("?", under.x + under.w / 2, under.y + under.h / 2 + 1);
      }
      g.restore();

      // the glass
      g.save();
      g.translate(lx, ly);
      g.rotate(Math.PI / 4 + Math.sin(t * 1.3) * 0.06);
      g.fillStyle = C.tangerine;
      rrect(g, R + 2, -8, 56, 16, 8); g.fill();
      g.fillStyle = C.ink;
      rrect(g, R - 2, -6, 12, 12, 3); g.fill();
      g.restore();
      g.strokeStyle = C.cobalt; g.lineWidth = 9;
      g.beginPath(); g.arc(lx, ly, R, 0, TAU); g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 4;
      g.beginPath(); g.arc(lx, ly, R - 12, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
      const look = att > 0.05 ? p : { x: lx + lens.vx, y: ly + lens.vy + 20 };
      eyes(g, lx, ly - 22, 22, 7, look.x, look.y, t, 0.45);
    },
  };
}

/* ---------- scene: offline ---------- */

function offlineScene() {
  const N = 15, SEG = 9;
  const pts = Array.from({ length: N }, (_, i) => ({ x: 170, y: 142 + i * SEG, px: 170, py: 142 + i * SEG }));
  const socket = { x: 318, y: 236 };
  const sparks = [];
  let retry = 0, lastSpark = 0;
  return {
    act(now) { if (!retry) retry = now; },
    draw(g, t, dt, p, att, now) {
      const cx = 168 + Math.sin(t * 0.7) * 10, cy = 96 + Math.sin(t * 1.4) * 6;
      // cable: verlet rope hanging from the cloud
      pts[0].x = cx; pts[0].y = cy + 40;
      const end = pts[N - 1];
      let ax = Math.sin(t * 1.1) * 120, ay = 700;
      let pull = null;
      if (retry) {
        const age = (now - retry) / 1000;
        if (age < 1.5) pull = socket; else retry = 0;
      } else if (att > 0.05) pull = p;
      for (let i = 1; i < N; i++) {
        const q = pts[i];
        const vx = (q.x - q.px) * 0.985, vy = (q.y - q.py) * 0.985;
        q.px = q.x; q.py = q.y;
        let fx = ax, fy = ay;
        if (pull && i === N - 1) {
          const dx = pull.x - q.x, dy = pull.y - q.y, d = Math.hypot(dx, dy) || 1;
          const f = (retry ? 5200 : 3400 * att) * Math.min(1, d / 30);
          fx += (dx / d) * f; fy += (dy / d) * f;
        }
        q.x += vx + fx * dt * dt; q.y += vy + fy * dt * dt;
      }
      for (let k = 0; k < 10; k++) {
        for (let i = 0; i < N - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          const diff = (d - SEG) / d;
          if (i === 0) { b.x -= dx * diff; b.y -= dy * diff; }
          else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
        }
        for (const q of pts) if (q.y > 276) q.y = 276;
      }
      // plug direction from the last segment
      const prev = pts[N - 2];
      const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
      const tipX = end.x + Math.cos(ang) * 22, tipY = end.y + Math.sin(ang) * 22;
      const near = Math.hypot(tipX - socket.x, tipY - socket.y);
      if (near < 46 && now - lastSpark > 60) {
        lastSpark = now;
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          sparks.push({ x: tipX, y: tipY, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140 - 60, life: 0.5 });
        }
      }

      // socket
      shadow(g, socket.x, 272, 40, 0.1);
      g.fillStyle = C.white;
      rrect(g, socket.x - 30, socket.y - 30, 60, 60, 14); g.fill();
      g.strokeStyle = C.cobalt; g.lineWidth = 3; g.stroke();
      g.fillStyle = C.ink;
      rrect(g, socket.x - 13, socket.y - 10, 6, 18, 3); g.fill();
      rrect(g, socket.x + 7, socket.y - 10, 6, 18, 3); g.fill();

      // cable
      g.strokeStyle = C.ink; g.lineWidth = 4; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < N - 1; i++) g.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
      g.lineTo(end.x, end.y); g.stroke();
      // plug
      g.save();
      g.translate(end.x, end.y); g.rotate(ang);
      g.fillStyle = C.tangerine;
      rrect(g, -2, -11, 18, 22, 5); g.fill();
      g.fillStyle = C.ink;
      rrect(g, 15, -7, 9, 4, 2); g.fill();
      rrect(g, 15, 3, 9, 4, 2); g.fill();
      g.restore();

      // sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt; s.vy += 400 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        g.strokeStyle = `rgba(245,131,31,${s.life * 2})`; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03); g.stroke();
      }

      // cloud
      shadow(g, cx, 272, 56, 0.08);
      g.fillStyle = C.cobalt;
      g.beginPath();
      for (const [x, y, r] of [[-44, 12, 28], [-14, -8, 36], [24, -2, 32], [48, 16, 24], [0, 20, 30]]) {
        g.moveTo(cx + x + r, cy + y); g.arc(cx + x, cy + y, r, 0, TAU);
      }
      g.fill();
      const look = att > 0.05 ? p : { x: end.x, y: end.y };
      eyes(g, cx + 2, cy + 6, 30, 10, look.x, look.y, t, 0.8, true);
      // a worried mouth when the cursor is close
      g.strokeStyle = C.white; g.lineWidth = 3;
      g.beginPath();
      const m = lerp(0.6, -0.6, att);
      g.moveTo(cx - 8, cy + 30); g.quadraticCurveTo(cx + 2, cy + 30 + m * 8, cx + 12, cy + 30); g.stroke();
    },
  };
}

/* ---------- wiring ---------- */

const makers = { inbox: inboxScene, search: searchScene, offline: offlineScene };
const scenes = [...document.querySelectorAll(".state")].map((el) => {
  const canvas = el.querySelector("canvas");
  const s = { el, canvas, g: canvas.getContext("2d"), scene: makers[el.dataset.scene](), att: 0, rect: null };
  el.querySelector("button").addEventListener("click", () => s.scene.act(performance.now()));
  return s;
});

function size() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  for (const s of scenes) {
    const r = s.canvas.getBoundingClientRect();
    s.canvas.width = Math.round(r.width * dpr);
    s.canvas.height = Math.round(r.height * dpr);
  }
}
addEventListener("resize", size);

let last = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - (last || now)) / 1000);
  last = now;
  const t = now / 1000;
  for (const s of scenes) {
    const r = s.canvas.getBoundingClientRect();
    const sc = 400 / r.width;
    const p = { x: (pointer.x - r.left) * sc, y: (pointer.y - r.top) * sc };
    const card = s.el.getBoundingClientRect();
    const inside = pointer.x > card.left - 40 && pointer.x < card.right + 40 && pointer.y > card.top - 40 && pointer.y < card.bottom + 40;
    s.att = lerp(s.att, inside ? 1 : 0, 1 - Math.exp(-dt * 5));
    // keep the point of attention inside the picture
    p.x = clamp(p.x, 10, 390); p.y = clamp(p.y, 10, 290);
    const g = s.g;
    g.setTransform(s.canvas.width / 400, 0, 0, s.canvas.width / 400, 0, 0);
    g.fillStyle = C.mint; g.fillRect(0, 0, 400, 300);
    s.scene.draw(g, t, dt, p, s.att, now);
  }
  requestAnimationFrame(frame);
}

await document.fonts.load("700 30px Gabarito");
size();
requestAnimationFrame(frame);
