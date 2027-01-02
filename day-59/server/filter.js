// The word filter. Text is lowercased, accents and look-alike digits are
// folded (0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s), repeated letters are
// squeezed, and then checked two ways: short terms must match a whole word,
// longer ones are also caught inside words and with spaces or dots between
// letters ("f.u.c.k", "s h i t").

const WORDS = [
  // profanity
  "fuck", "fucker", "fucking", "motherfucker", "shit", "shitty", "bullshit", "cunt", "bitch", "bastard", "asshole", "dick", "dickhead",
  "cock", "pussy", "twat", "wanker", "prick", "slut", "whore", "jizz", "cum", "tits", "boobs", "porn", "nude", "nudes", "sex", "sexy",
  "horny", "blowjob", "handjob", "rape", "rapist", "molest", "pedo", "paedo", "pedophile",
  // slurs
  "nigger", "nigga", "negro", "chink", "gook", "spic", "wetback", "kike", "faggot", "fag", "dyke", "tranny", "retard", "retarded",
  "paki", "coon", "raghead", "towelhead", "beaner", "gypsy", "cracker", "honky",
  // harm
  "kys", "bomb", "nazi", "hitler", "heil", "isis", "terrorist",
  // spam
  "crypto", "bitcoin", "onlyfans", "telegram", "whatsapp", "casino", "viagra", "promo", "discount", "subscribe",
];
// Words that contain a listed term but are fine.
const ALLOW = ["cocktail", "cockatoo", "peacock", "hancock", "dickens", "scunthorpe", "assess", "grasshopper", "bassist", "class", "pass", "glass",
  "shitake", "cumin", "cucumber", "document", "circumstance", "sextet", "essex", "sussex",
  "therapist", "grape", "drape", "scrape", "bombay", "bombastic", "crackers", "spice", "spicy", "pakistan"];

const FOLD = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i", "|": "i" };
const SHORT = 4; // terms up to this length must be whole words

export function normalize(text) {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[013457@$!|]/g, (c) => FOLD[c]).replace(/(.)\1{2,}/g, "$1$1");
}

export function blocked(text) {
  const t = normalize(text);
  const words = t.split(/[^a-z]+/).filter(Boolean);
  const squeeze = (w) => w.replace(/(.)\1+/g, "$1");
  for (const w of words) {
    if (ALLOW.includes(w)) continue;
    for (const bad of WORDS) {
      if (w === bad || squeeze(w) === squeeze(bad)) return bad;
      if (bad.length > SHORT && w.includes(bad)) return bad;
      // plurals and -ing/-er forms of short words
      if (bad.length <= SHORT && new RegExp(`^${bad}(s|es|ed|er|ers|ing|y)$`).test(w)) return bad;
    }
  }
  // letters split by spaces or punctuation: "f u c k", "s.h.i.t"
  const joined = t.replace(/[^a-z]/g, "");
  const spaced = /(?:\b[a-z]\b[^a-z]*){4,}/.test(t);
  if (spaced) for (const bad of WORDS) if (bad.length >= 4 && joined.includes(bad)) return bad;
  return null;
}

const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\s?(\.|dot)\s?(com|net|org|io|co|app|dev|xyz|ru|me|gg|ly|tk)\b|@[a-z0-9_]{3,})/i;
const DIGITS = /\d[\d\s().-]{6,}\d/;

// One line for the person, or "" if the wish can go up.
export function check(raw) {
  if (typeof raw !== "string") return "Write a wish first.";
  const text = raw.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, "").replace(/\s+/g, " ").trim();
  if (text.length < 2) return "A few more words.";
  if (text.length > 60) return "Keep it under 60 characters.";
  if (LINK.test(text) || DIGITS.test(text)) return "No links, handles or numbers, just the wish.";
  if (/(.)\1{5,}/.test(text) || !/[\p{L}]{2,}/u.test(text)) return "That doesn't look like a wish.";
  if (blocked(text)) return "The river won't carry that one. Try a kinder wish.";
  return "";
}

export const clean = (raw) => raw.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, "").replace(/\s+/g, " ").trim();
