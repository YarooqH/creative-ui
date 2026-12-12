// Bakery Brand Sheet: an identity sheet for a made-up bakery. Each season brings
// its own accent colour, motif, tagline and counter special; switching seasons
// sweeps the new accent across the page and rebuilds the mark, bag and pattern.

const SEASONS = {
  spring: {
    name: "Rhubarb", hex: "#E9799B",
    tag: "Bread from the corner oven, since this morning.",
    item: "Rhubarb and custard bun",
    desc: "Laminated dough, vanilla custard, roasted forced rhubarb on top.",
    price: "3.80",
  },
  summer: {
    name: "Apricot", hex: "#F3A13B",
    tag: "Open early, before the heat gets in.",
    item: "Apricot and almond galette",
    desc: "Rye pastry, frangipane and halved apricots, baked dark at the edges.",
    price: "4.20",
  },
  autumn: {
    name: "Cranberry", hex: "#B3303D",
    tag: "Warm loaves for shorter afternoons.",
    item: "Cranberry walnut sourdough",
    desc: "Two days of proofing, a crackled crust and a purple crumb.",
    price: "6.50",
  },
  winter: {
    name: "Frost", hex: "#5B8FD6",
    tag: "Lights on, ovens on, door shut against the cold.",
    item: "Cardamom morning knot",
    desc: "Brioche twisted with cardamom sugar and finished with a frost of icing.",
    price: "3.60",
  },
};

const FLOUR = "#f6f1e7", RYE = "#4a2f1b";
const accentOf = (s) => SEASONS[s].hex;

/* ---------- motifs, each drawn around (0,0) at roughly unit 20 ---------- */

function motif(season, fill, stroke = RYE) {
  switch (season) {
    case "spring": { // a five-petal blossom
      let s = "";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        s += `<ellipse cx="${(Math.cos(a) * 9).toFixed(2)}" cy="${(Math.sin(a) * 9).toFixed(2)}" rx="8" ry="6" transform="rotate(${(a * 180) / Math.PI} ${(Math.cos(a) * 9).toFixed(2)} ${(Math.sin(a) * 9).toFixed(2)})" fill="${fill}"/>`;
      }
      return s + `<circle r="4.5" fill="${stroke}"/>`;
    }
    case "summer": // an apricot with a leaf
      return `<circle r="13" fill="${fill}"/><path d="M0 -13 C-2 -6 -2 6 0 13" stroke="${stroke}" stroke-width="1.6" fill="none" opacity="0.5"/>` +
        `<path d="M2 -12 C8 -22 18 -20 20 -16 C14 -12 8 -10 2 -12 Z" fill="${stroke}"/>`;
    case "autumn": // a leaf
      return `<path d="M0 -18 C12 -12 16 0 0 18 C-16 0 -12 -12 0 -18 Z" fill="${fill}"/>` +
        `<path d="M0 -14 L0 22 M0 -2 L7 -8 M0 6 L-7 0" stroke="${stroke}" stroke-width="2" stroke-linecap="round" fill="none"/>`;
    default: { // a snowflake
      let s = "";
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 360;
        s += `<g transform="rotate(${a})"><path d="M0 0 L0 -17 M0 -10 L-5 -15 M0 -10 L5 -15" stroke="${fill}" stroke-width="3.2" stroke-linecap="round" fill="none"/></g>`;
      }
      return s + `<circle r="3" fill="${fill}"/>`;
    }
  }
}

/* ---------- the mark: a scored round loaf with a seasonal sprig ---------- */

function mark(season) {
  const acc = accentOf(season);
  return `
    <ellipse cx="120" cy="196" rx="86" ry="10" fill="${RYE}" opacity="0.12"/>
    <path d="M30 170 C30 96 72 58 120 58 C168 58 210 96 210 170 C210 186 196 192 120 192 C44 192 30 186 30 170 Z" fill="${RYE}"/>
    <g stroke="${FLOUR}" stroke-width="7" stroke-linecap="round" fill="none">
      <path d="M78 98 C92 118 96 146 90 176"/>
      <path d="M120 82 C134 108 136 146 128 182"/>
      <path d="M162 98 C174 120 174 148 166 176"/>
    </g>
    <g transform="translate(120 52) scale(1.6)">${motif(season, acc)}</g>`;
}

/* ---------- the bag ---------- */

function bag(season) {
  const acc = accentOf(season);
  const onDark = season === "autumn";
  let band = "";
  for (let i = 0; i < 6; i++) band += `<g transform="translate(${92 + i * 28} 196) scale(0.62)">${motif(season, i % 2 ? RYE : acc, onDark ? FLOUR : RYE)}</g>`;
  return `
    <ellipse cx="160" cy="286" rx="104" ry="9" fill="${RYE}" opacity="0.18"/>
    <path d="M72 78 L248 78 L262 280 L58 280 Z" fill="${FLOUR}"/>
    <path d="M72 78 L248 78 L244 52 L76 52 Z" fill="#e4d9c3"/>
    <path d="M82 60 L92 70 L102 60 L112 70 L122 60 L132 70 L142 60 L152 70 L162 60 L172 70 L182 60 L192 70 L202 60 L212 70 L222 60 L232 70 L240 62" stroke="${RYE}" stroke-width="2" fill="none" opacity="0.35"/>
    <rect x="62" y="178" width="196" height="36" fill="${FLOUR}"/>
    <rect x="62" y="178" width="196" height="36" fill="${acc}" opacity="0.22"/>
    ${band}
    <circle cx="160" cy="132" r="36" fill="${acc}"/>
    <circle cx="160" cy="132" r="36" fill="none" stroke="${RYE}" stroke-width="2.5" stroke-dasharray="3 5"/>
    <text x="160" y="128" text-anchor="middle" font-family="Bowlby One" font-size="11" fill="${onDark ? FLOUR : RYE}">PROOF</text>
    <text x="160" y="145" text-anchor="middle" font-family="Bowlby One" font-size="11" fill="${onDark ? FLOUR : RYE}">&amp; CRUMB</text>
    <text x="160" y="250" text-anchor="middle" font-family="Atkinson Hyperlegible" font-weight="700" font-size="12" fill="${RYE}">${SEASONS[season].name.toUpperCase()} SEASON</text>`;
}

/* ---------- the pattern tile, as an SVG background ---------- */

function pattern(season) {
  const acc = accentOf(season);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
    <rect width="56" height="56" fill="${FLOUR}"/>
    <g transform="translate(14 14) scale(0.5)">${motif(season, acc)}</g>
    <g transform="translate(42 42) scale(0.5) rotate(30)">${motif(season, RYE, acc)}</g>
    <circle cx="42" cy="12" r="2" fill="${RYE}" opacity="0.4"/><circle cx="12" cy="44" r="2" fill="${RYE}" opacity="0.4"/>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/* ---------- apply ---------- */

const $ = (id) => document.getElementById(id);
function render(season) {
  const s = SEASONS[season];
  document.body.dataset.season = season;
  $("mark").innerHTML = mark(season);
  $("bag").innerHTML = bag(season);
  $("pattern").style.backgroundImage = pattern(season);
  $("acc-name").textContent = s.name;
  $("acc-hex").textContent = s.hex;
  $("tag").textContent = s.tag;
  $("item").textContent = s.item;
  $("desc").textContent = s.desc;
  $("price").innerHTML = `<span>£${s.price}</span>`;
  for (const b of document.querySelectorAll(".seasons button")) b.setAttribute("aria-pressed", b.dataset.s === season);
}

const sweep = document.querySelector(".sweep");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let current = "spring", busy = false;
function choose(season) {
  if (season === current || busy) return;
  current = season;
  if (reduce) { render(season); return; }
  busy = true;
  // the band takes the new colour, sweeps in, and the sheet swaps underneath it
  sweep.style.background = accentOf(season);
  sweep.classList.remove("go");
  void sweep.offsetWidth;
  sweep.classList.add("go");
  setTimeout(() => {
    render(season);
    document.querySelectorAll(".swap").forEach((el, i) => {
      el.classList.remove("pop");
      void el.getBoundingClientRect();
      el.style.animationDelay = `${120 + i * 70}ms`;
      el.classList.add("pop");
    });
  }, 400);
  setTimeout(() => { busy = false; }, 900);
}

for (const b of document.querySelectorAll(".seasons button")) b.addEventListener("click", () => choose(b.dataset.s));

render("spring");
