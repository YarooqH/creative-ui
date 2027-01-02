// One Circle: twelve posters from one circle. Each composition is a list of
// pieces, and every piece is still the circle: a centre, a radius and a
// rectangle that crops it. Scrolling morphs every number from one poster to
// the next; pieces a poster doesn't need fold back into one it does, so the
// circle visibly splits, merges and repeats. A wipe swaps the ground colour.

const Y = "#ffc20e", K = "#000000", W = "#ffffff";
const FULL = [0, 0, 600, 800];
const P = (cx, cy, r, fill, clip = FULL) => ({ cx, cy, r, fill, clip });

const COMPS = [
  { word: "Whole", bg: W, top: K, bot: K, pieces: [P(300, 400, 200, K)] },
  { word: "Halved", bg: Y, top: K, bot: K, pieces: [
    P(300, 360, 200, K, [0, 0, 600, 360]),
    P(300, 440, 200, K, [0, 440, 600, 360]),
  ] },
  { word: "Sliced", bg: K, top: W, bot: W, pieces: [
    P(300, 330, 200, Y, [0, 0, 233, 800]),
    P(300, 400, 200, Y, [241, 0, 118, 800]),
    P(300, 470, 200, Y, [367, 0, 233, 800]),
  ] },
  { word: "Eclipse", bg: Y, top: K, bot: K, pieces: [
    P(300, 400, 210, K),
    P(372, 352, 176, Y),
  ] },
  { word: "Quartered", bg: W, top: K, bot: K, pieces: [
    P(276, 376, 200, K, [0, 0, 276, 376]),
    P(324, 376, 200, K, [324, 0, 276, 376]),
    P(276, 424, 200, K, [0, 424, 276, 376]),
    P(324, 424, 200, K, [324, 424, 276, 376]),
  ] },
  { word: "Row", bg: K, top: W, bot: W, pieces: [
    P(96, 400, 62, Y), P(232, 400, 62, Y), P(368, 400, 62, Y), P(504, 400, 62, Y),
  ] },
  { word: "Stacked", bg: Y, top: K, bot: K, pieces: [
    P(300, 300, 200, K, [0, 100, 600, 200]),
    P(300, 480, 200, K, [0, 280, 600, 200]),
    P(300, 660, 200, K, [0, 460, 600, 200]),
  ] },
  { word: "Cropped", bg: K, top: W, bot: K, pieces: [P(150, 860, 560, W)] },
  { word: "Grid", bg: W, top: K, bot: K, pieces: (() => {
    const a = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) a.push(P(150 + c * 150, 250 + r * 150, 62, (r + c) % 2 ? Y : K));
    return a;
  })() },
  { word: "Bitten", bg: Y, top: K, bot: K, pieces: [P(300, 410, 210, K), P(470, 270, 112, Y)] },
  { word: "Rising", bg: W, top: K, bot: W, pieces: [
    P(300, 560, 180, Y, [0, 0, 600, 560]),
    P(300, 1620, 1060, K),
  ] },
  { word: "Whole again", bg: K, top: W, bot: W, pieces: [P(300, 400, 200, Y)] },
];
const N = 12, MAXP = 10;

// give every composition MAXP pieces: extras sit on top of a real piece
for (const c of COMPS) {
  const real = c.pieces.length;
  for (let i = real; i < MAXP; i++) c.pieces.push({ ...c.pieces[i % real] });
}

/* ---------- build the SVG ---------- */
const NS = "http://www.w3.org/2000/svg";
const defs = document.getElementById("defs"), shapes = document.getElementById("shapes");
const bg0 = document.getElementById("bg0"), bg1 = document.getElementById("bg1");
const tTitle = document.getElementById("tTitle"), tNum = document.getElementById("tNum"), tWord = document.getElementById("tWord");
const numEl = document.getElementById("num"), wordEl = document.getElementById("word");
const els = [];
for (let i = 0; i < MAXP; i++) {
  const cp = document.createElementNS(NS, "clipPath");
  cp.id = `c${i}`;
  const rect = document.createElementNS(NS, "rect");
  cp.append(rect);
  defs.append(cp);
  const circ = document.createElementNS(NS, "circle");
  circ.setAttribute("clip-path", `url(#c${i})`);
  shapes.append(circ);
  els.push({ rect, circ });
}

/* ---------- morph ---------- */
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let lastKey = "";
function draw(p) {
  const i = Math.min(N - 1, Math.floor(p));
  const j = Math.min(N - 1, i + 1);
  // hold each poster for a while, then move briskly to the next
  const t = i === j ? 0 : ease(smooth(0.3, 0.8, p - i));
  const A = COMPS[i], B = COMPS[j];
  for (let k = 0; k < MAXP; k++) {
    const a = A.pieces[k], b = B.pieces[k];
    // stagger the pieces slightly so a split reads as a split
    const tk = Math.min(1, Math.max(0, t * 1.25 - k * 0.025));
    const { rect, circ } = els[k];
    circ.setAttribute("cx", lerp(a.cx, b.cx, tk).toFixed(2));
    circ.setAttribute("cy", lerp(a.cy, b.cy, tk).toFixed(2));
    circ.setAttribute("r", Math.max(0, lerp(a.r, b.r, tk)).toFixed(2));
    circ.setAttribute("fill", tk < 0.5 ? a.fill : b.fill);
    rect.setAttribute("x", lerp(a.clip[0], b.clip[0], tk).toFixed(2));
    rect.setAttribute("y", lerp(a.clip[1], b.clip[1], tk).toFixed(2));
    rect.setAttribute("width", lerp(a.clip[2], b.clip[2], tk).toFixed(2));
    rect.setAttribute("height", lerp(a.clip[3], b.clip[3], tk).toFixed(2));
  }
  // ground: the next colour wipes down from the top
  bg0.setAttribute("fill", A.bg);
  bg1.setAttribute("fill", B.bg);
  bg1.setAttribute("height", (t * 800).toFixed(2));
  const top = t > 0.08 ? B.top : A.top, bot = t > 0.94 ? B.bot : A.bot;
  tTitle.setAttribute("fill", top);
  tNum.setAttribute("fill", top);
  tWord.setAttribute("fill", bot);
  const cur = t > 0.5 ? j : i;
  const key = String(cur);
  if (key !== lastKey) {
    lastKey = key;
    const n = String(cur + 1).padStart(2, "0");
    tNum.textContent = `${n}/12`;
    tWord.textContent = COMPS[cur].word;
    numEl.textContent = n;
    wordEl.textContent = COMPS[cur].word;
  }
}

const track = document.getElementById("track");
let target = 0, shown = 0, last = performance.now();
function readScroll() {
  const max = track.offsetHeight - innerHeight;
  target = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) * (N - 1) : 0;
}
addEventListener("scroll", readScroll, { passive: true });
addEventListener("resize", readScroll);
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  shown += (target - shown) * (1 - Math.exp(-dt * 10));
  if (Math.abs(target - shown) < 0.0005) shown = target;
  draw(shown);
  requestAnimationFrame(frame);
}
readScroll();
shown = target;
draw(shown);
requestAnimationFrame(frame);
