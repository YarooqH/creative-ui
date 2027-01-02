// Night Train: scrolling carries the train along the line. The landscape
// passes the window in layers at different speeds, the day goes down
// through gold into night, and the train eases to a stop at each station,
// one chapter each.

const cv = document.getElementById("view");
const g = cv.getContext("2d");
const track = document.getElementById("track");
const root = document.documentElement;
const el = { stop: document.getElementById("stop"), name: document.getElementById("name"), time: document.getElementById("time"), line: document.getElementById("line"), next: document.getElementById("next") };

const STOPS = [
  { name: "Wellow", time: "16:40", line: "We pull out with the sun still high over the fields." },
  { name: "Ashby Fen", time: "18:05", line: "The light goes gold and long. Cows stand in their own shadows." },
  { name: "Marten Cross", time: "19:20", line: "Dusk. Someone on the platform waves at a different train." },
  { name: "Coldharbour", time: "21:10", line: "The lamps are on. The glass starts to show the carriage back to us." },
  { name: "Lantern Bay", time: "23:45", line: "End of the line. The moon is out on the water." },
];
const SEG = 3200;   // track distance between stations, in near-layer pixels

let W = 0, H = 0, dpr = 1;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  const r = cv.getBoundingClientRect();
  W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
}
addEventListener("resize", resize);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lerp = (a, b, k) => a + (b - a) * k;
const mixc = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const css = (c, a = 1) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;
// colour keyframes over the journey
function keyed(keys, t) {
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [t0, c0] = keys[i - 1], [t1, c1] = keys[i]; return mixc(hex(c0), hex(c1), (t - t0) / (t1 - t0)); }
  return hex(keys[keys.length - 1][1]);
}
const SKY_TOP = [[0, "#8fb8c6"], [0.28, "#7d9fb0"], [0.48, "#34506a"], [0.66, "#0e1d2a"], [1, "#07111a"]];
const SKY_LOW = [[0, "#e4eee4"], [0.28, "#f2c88b"], [0.46, "#e0854a"], [0.6, "#3a3f52"], [0.72, "#14283a"], [1, "#10243a"]];
const LAYERS = [
  // factor, base y (fraction of H), amplitude, seed, day colour, night colour
  { f: 0.04, y: 0.56, a: 0.12, s: 1.3, day: "#a9c2bd", dusk: "#b5887a", night: "#16283a" },
  { f: 0.12, y: 0.63, a: 0.07, s: 4.1, day: "#86a78c", dusk: "#8a6a5a", night: "#0f2030" },
  { f: 0.3, y: 0.7, a: 0.04, s: 7.7, day: "#5f8a66", dusk: "#5a4a3e", night: "#0b1926" },
];
const n1 = (x, s) => Math.sin(x * 0.0021 + s) * 0.55 + Math.sin(x * 0.0057 + s * 2.3) * 0.3 + Math.sin(x * 0.013 + s * 4.1) * 0.15;
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

let target = 0, s = 0, lastStop = -1;
function readScroll() {
  const max = track.offsetHeight - innerHeight;
  target = max > 0 ? clamp(scrollY / max) : 0;
}
addEventListener("scroll", readScroll, { passive: true });

// distance travelled: eases into each station and holds there a moment
function distance(p) {
  const k = p * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(k)), u = k - i;
  return (i + smooth(clamp((u - 0.14) / 0.72))) * SEG;
}

function draw(time) {
  s += (target - s) * 0.14;
  if (Math.abs(target - s) < 1e-4) s = target;
  const d = distance(s);
  const t = s;                                          // time of day follows the journey
  const night = smooth(clamp((t - 0.42) / 0.3));
  const sea = smooth(clamp((t - 0.8) / 0.17));
  root.style.setProperty("--night", night.toFixed(3));

  // the chapter under the sill
  const k = s * (STOPS.length - 1), near = Math.round(k), atStop = Math.abs(k - near) < 0.16;
  if (atStop && near !== lastStop) {
    lastStop = near; const st = STOPS[near];
    el.name.textContent = st.name; el.time.textContent = st.time; el.line.textContent = st.line;
  }
  el.stop.classList.toggle("away", !atStop);
  el.next.textContent = near === STOPS.length - 1 && atStop ? "Last stop" : atStop ? (near === 0 ? "Scroll to ride" : "") : "Next: " + STOPS[Math.min(STOPS.length - 1, Math.ceil(k))].name;

  const moving = Math.abs(target - s) * 60;              // how fast the scenery is going
  const bob = Math.sin(d * 0.03) * Math.min(1.5, moving * 40);

  g.setTransform(dpr, 0, 0, dpr, 0, bob * dpr);
  // sky
  const sky = g.createLinearGradient(0, 0, 0, H * 0.75);
  sky.addColorStop(0, css(keyed(SKY_TOP, t))); sky.addColorStop(1, css(keyed(SKY_LOW, t)));
  g.fillStyle = sky; g.fillRect(0, -4, W, H + 8);

  // stars
  if (night > 0) for (let i = 0; i < 120; i++) {
    const x = rnd(i) * W, y = rnd(i + 500) * H * 0.55, tw = 0.6 + 0.4 * Math.sin(time * 0.002 + i);
    g.fillStyle = `rgba(227, 233, 240, ${night * tw * (0.25 + rnd(i + 900) * 0.6)})`; g.fillRect(x, y, 1.6, 1.6);
  }
  // the sun goes down; the moon comes up
  const sunY = lerp(H * 0.18, H * 0.68, smooth(clamp(t / 0.5)));
  if (t < 0.55) {
    const sx = W * 0.72, sc = mixc(hex("#fff4dc"), hex("#f4a13b"), clamp(t / 0.45));
    const glow = g.createRadialGradient(sx, sunY, 0, sx, sunY, H * 0.35);
    glow.addColorStop(0, css(sc, 0.5)); glow.addColorStop(1, css(sc, 0));
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.fillStyle = css(sc); g.beginPath(); g.arc(sx, sunY, H * 0.05, 0, 7); g.fill();
  }
  const moonUp = smooth(clamp((t - 0.55) / 0.35));
  const mx = W * 0.3, my = lerp(H * 0.62, H * 0.2, moonUp);
  if (moonUp > 0) {
    const mg = g.createRadialGradient(mx, my, 0, mx, my, H * 0.3);
    mg.addColorStop(0, `rgba(227, 233, 240, ${0.28 * moonUp})`); mg.addColorStop(1, "rgba(227, 233, 240, 0)");
    g.fillStyle = mg; g.fillRect(0, 0, W, H);
    g.fillStyle = `rgba(227, 233, 240, ${moonUp})`; g.beginPath(); g.arc(mx, my, H * 0.042, 0, 7); g.fill();
  }

  // far ranges and hills; they sink into the sea near the end
  const dusk = 1 - Math.abs(clamp((t - 0.42) / 0.22, -1, 1));
  LAYERS.forEach((L, li) => {
    const col = mixc(mixc(hex(L.day), hex(L.dusk), clamp(t / 0.45)), hex(L.night), night);
    const off = d * L.f, base = H * lerp(L.y, 0.66 + li * 0.012, sea), amp = H * L.a * (1 - sea * 0.92);
    g.fillStyle = css(col); g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, base - (n1(x + off, L.s) * 0.5 + 0.5) * amp);
    g.lineTo(W, H); g.fill();
    // cottages on the nearest hills, windows lit after dusk
    if (li === 2) {
      const step = 260, first = Math.floor((off - 40) / step);
      for (let j = first; j < first + W / step + 2; j++) {
        if (rnd(j) < 0.45) continue;
        const wx = j * step + rnd(j + 7) * 120 - off, wy = base - (n1(wx + off, L.s) * 0.5 + 0.5) * amp;
        if (wy > H * 0.75) continue;
        g.fillStyle = css(mixc(col, [0, 0, 0], 0.25)); g.fillRect(wx - 9, wy - 12, 18, 14);
        g.beginPath(); g.moveTo(wx - 11, wy - 11); g.lineTo(wx, wy - 20); g.lineTo(wx + 11, wy - 11); g.fill();
        const lit = clamp((night - rnd(j + 3) * 0.5) * 3) * (1 - sea);
        if (lit > 0) {
          g.fillStyle = `rgba(244, 161, 59, ${lit})`; g.fillRect(wx - 5, wy - 8, 4, 4); g.fillRect(wx + 2, wy - 8, 4, 4);
          const lg = g.createRadialGradient(wx, wy - 6, 0, wx, wy - 6, 26); lg.addColorStop(0, `rgba(244, 161, 59, ${0.25 * lit})`); lg.addColorStop(1, "rgba(244, 161, 59, 0)");
          g.fillStyle = lg; g.fillRect(wx - 30, wy - 32, 60, 52);
        }
      }
    }
  });

  // the sea, with the moon laid across it
  if (sea > 0) {
    const sy = H * 0.68;
    g.fillStyle = css(mixc(hex("#0d2233"), hex("#0a1b29"), night), sea); g.fillRect(0, sy, W, H - sy);
    for (let i = 0; i < 30; i++) {
      const yy = sy + 3 + i * 3.4, ww = 18 + i * 4 + Math.sin(time * 0.002 + i) * 8;
      g.fillStyle = `rgba(227, 233, 240, ${sea * moonUp * (0.6 - i * 0.017)})`;
      g.fillRect(mx - ww / 2 + Math.sin(time * 0.0015 + i * 1.7) * 6, yy, ww, 1.6);
    }
  }

  // ground the line runs on
  const gcol = mixc(mixc(hex("#45704c"), hex("#4a3a2e"), clamp(t / 0.45)), hex("#06121c"), night);
  g.fillStyle = css(gcol); g.fillRect(0, H * (0.79 + sea * 0.09), W, H);

  // stations: platform, lamps and a name board, at the near layer's speed
  STOPS.forEach((st, i) => {
    const px = i * SEG - d + W / 2;
    if (px < -1400 || px > W + 1400) return;
    const top = H * 0.8, pl = px - 900, pr = px + 900;
    g.fillStyle = css(mixc(hex("#9aa49c"), hex("#26323a"), night)); g.fillRect(pl, top, pr - pl, H - top);
    g.fillStyle = css(mixc(hex("#e3e9f0"), hex("#8f9aa3"), night)); g.fillRect(pl, top, pr - pl, 4);
    for (let lx = pl + 120; lx < pr; lx += 300) {
      const glowA = 0.15 + night * 0.85;
      const lg = g.createRadialGradient(lx, top - H * 0.2, 0, lx, top - H * 0.2, H * 0.22);
      lg.addColorStop(0, `rgba(244, 161, 59, ${0.45 * glowA})`); lg.addColorStop(1, "rgba(244, 161, 59, 0)");
      g.fillStyle = lg; g.fillRect(lx - H * 0.25, top - H * 0.45, H * 0.5, H * 0.5);
      g.fillStyle = `rgba(244, 161, 59, ${0.2 * glowA})`; g.beginPath(); g.ellipse(lx, top + 18, 90, 12, 0, 0, 7); g.fill();
      g.fillStyle = css(mixc(hex("#26352d"), hex("#05090c"), night)); g.fillRect(lx - 2, top - H * 0.2, 4, H * 0.2);
      g.fillStyle = css(mixc(hex("#fff1d8"), hex("#f4a13b"), night)); g.beginPath(); g.arc(lx, top - H * 0.2, 5, 0, 7); g.fill();
    }
    // name board
    const bw = Math.max(200, H * 0.42), bh = H * 0.14, by = top - H * 0.3;
    g.fillStyle = css(mixc(hex("#26352d"), hex("#05090c"), night)); g.fillRect(px - bw * 0.38, by + bh, 5, top - by - bh); g.fillRect(px + bw * 0.38 - 5, by + bh, 5, top - by - bh);
    g.fillStyle = "#24493a"; g.fillRect(px - bw / 2, by, bw, bh);
    g.fillStyle = "#e3e9f0"; g.font = `${bh * 0.86}px "Six Caps"`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(st.name.toUpperCase(), px, by + bh * 0.54);
  });

  // telegraph poles and the sagging wires between them
  const pcol = mixc(hex("#2c3a30"), hex("#03080c"), night), pstep = 420, poff = d * 1.0;
  const pfirst = Math.floor(poff / pstep) - 1;
  g.strokeStyle = css(pcol, 0.8); g.lineWidth = 1.2;
  for (let j = pfirst; j < pfirst + W / pstep + 3; j++) {
    const x = j * pstep - poff, x2 = x + pstep, ty = H * 0.3;
    const wx = j * pstep - W / 2, si = Math.round(wx / SEG);   // no poles across a platform
    if (Math.abs(wx - si * SEG) < 1000) continue;
    g.fillStyle = css(pcol); g.fillRect(x - 3, ty, 6, H * 0.52); g.fillRect(x - 22, ty + 10, 44, 4);
    for (const dy of [12, 22]) { g.beginPath(); g.moveTo(x - 18, ty + dy); g.quadraticCurveTo((x + x2) / 2, ty + dy + 34, x2 - 18, ty + dy); g.stroke(); }
  }
  // a hedge right by the track, fastest of all
  const hcol = mixc(hex("#2d5236"), hex("#02070a"), night), hoff = d * 1.9;
  g.fillStyle = css(hcol); g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W + 10; x += 10) g.lineTo(x, H * 0.9 - (n1((x + hoff) * 3, 9.1) * 0.5 + 0.5) * H * 0.06);
  g.lineTo(W, H); g.fill();

  // the glass: a faint reflection of the carriage lamp once it is dark out
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (night > 0) {
    const rg = g.createRadialGradient(W * 0.82, H * 0.16, 0, W * 0.82, H * 0.16, H * 0.3);
    rg.addColorStop(0, `rgba(244, 161, 59, ${0.18 * night})`); rg.addColorStop(1, "rgba(244, 161, 59, 0)");
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }
  const sheen = g.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0.2, "rgba(255, 255, 255, 0)"); sheen.addColorStop(0.32, "rgba(255, 255, 255, 0.05)"); sheen.addColorStop(0.4, "rgba(255, 255, 255, 0)");
  g.fillStyle = sheen; g.fillRect(0, 0, W, H);

  requestAnimationFrame(draw);
}

document.fonts.ready.then(() => { resize(); readScroll(); s = target; requestAnimationFrame(draw); });
