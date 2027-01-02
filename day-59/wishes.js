// Where wishes come from and go to.
//
// With a wish API set in <meta name="wish-api">, the river is shared: it
// loads recent wishes from everyone, polls for new ones, and sends yours to
// the server (which filters, rate-limits and hides reported wishes). With no
// API set, it runs on its own: a handful of seed wishes plus the ones you
// write, kept in this browser.

const API = (document.querySelector('meta[name="wish-api"]')?.content || "").replace(/\/$/, "");
export const shared = Boolean(API);

const SEED = [
  "rain for the garden", "that Nani's knees stop aching", "pass on Thursday", "a quiet year", "find the cat",
  "her new job goes well", "come home soon", "more letters, fewer emails", "the bakery opens in spring",
  "sleep through the night", "one more summer at the lake", "be brave enough to ask", "the scan is clear",
  "a good harvest", "dad fixes the boat", "a small house with a big window", "say yes this time",
  "that she forgives me", "first steps before June", "find my way back", "learn to swim at forty",
  "the twins get along", "finish the novel", "a dog named Pickle", "snow on my birthday",
  "courage for the interview", "that grandpa remembers my name", "the shop makes rent", "see the sea again",
  "let the fever break", "fewer mornings in traffic", "he calls back", "a kinder winter",
];

const MINE = "lantern-wishes:mine";
const mine = () => { try { return JSON.parse(localStorage.getItem(MINE) || "[]"); } catch { return []; } };

// A quick check in the page, for instant feedback. The server has the final say.
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|app|dev|xyz|ru|me|gg)\b|@[a-z0-9_]{3,})/i;
const DIGITS = /\d[\d\s().-]{6,}\d/;
export function precheck(text) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length < 2) return "A few more words.";
  if (t.length > 60) return "Keep it under 60 characters.";
  if (LINK.test(t) || DIGITS.test(t)) return "No links, handles or numbers, just the wish.";
  return "";
}

let last = 0;

// Recent wishes, newest first: [{ id, text, at }]
export async function load(limit = 60) {
  if (!shared) {
    const now = Date.now();
    const seeds = SEED.map((text, i) => ({ id: "s" + i, text, at: now - (i * 37 + 11) * 60e3 }));
    return [...mine(), ...seeds].slice(0, limit);
  }
  const res = await fetch(`${API}/wishes?limit=${limit}`);
  if (!res.ok) throw new Error("load " + res.status);
  const { wishes, total } = await res.json();
  if (wishes[0]) last = wishes[0].at;
  load.total = total;
  return wishes;
}

// Wishes released since the last look, oldest first.
export async function fresh() {
  if (!shared) return [];
  const res = await fetch(`${API}/wishes?since=${last}`);
  if (!res.ok) return [];
  const { wishes, total } = await res.json();
  if (wishes[0]) last = Math.max(last, wishes[0].at);
  load.total = total;
  return wishes.reverse();
}

// Send a wish. Resolves to { wish } or { error } with a line to show.
export async function send(text) {
  const bad = precheck(text);
  if (bad) return { error: bad };
  const wish = { id: "m" + Date.now(), text: text.trim(), at: Date.now() };
  if (!shared) {
    localStorage.setItem(MINE, JSON.stringify([wish, ...mine()].slice(0, 20)));
    return { wish };
  }
  try {
    const res = await fetch(`${API}/wishes`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: wish.text }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { error: body.error || "The river is busy. Try again in a moment." };
    last = Math.max(last, body.wish.at);
    load.total = (load.total || 0) + 1;
    return { wish: body.wish };
  } catch {
    return { error: "Couldn't reach the river. Check your connection." };
  }
}

export async function report(id) {
  if (!shared || !/^\d+$/.test(String(id))) return true;
  try { return (await fetch(`${API}/wishes/${id}/report`, { method: "POST" })).ok; } catch { return false; }
}

export function ago(at) {
  const m = Math.max(0, Math.round((Date.now() - at) / 60e3));
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d > 1 ? "s" : ""} ago`;
}
