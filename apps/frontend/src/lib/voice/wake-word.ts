/**
 * Hands-free name matching. Recognisers spell a name differently ("Astra",
 * "Astraa", "एस्ट्रा", "अस्त्रा"), so both sides are reduced to a rough Latin
 * consonant skeleton and compared with a small edit distance.
 */

const VOWELS = new Set(["a", "e", "i", "o", "u", "y"]);

const DEVANAGARI_LATIN: Record<string, string> = {
  अ: "a", आ: "a", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "e", ओ: "o", औ: "o", ऑ: "o", ऋ: "ri",
  क: "k", ख: "k", ग: "g", घ: "g", ङ: "n", च: "ch", छ: "ch", ज: "j", झ: "j", ञ: "n",
  ट: "t", ठ: "t", ड: "d", ढ: "d", ण: "n", त: "t", थ: "t", द: "d", ध: "d", न: "n",
  प: "p", फ: "f", ब: "b", भ: "b", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h",
  "क़": "k", "ख़": "k", "ग़": "g", "ज़": "z", "ड़": "r", "ढ़": "r", "फ़": "f",
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "e", "ो": "o", "ौ": "o", "ॉ": "o", "ृ": "ri",
  "ं": "n", "ँ": "n", "ः": "h", "्": "", "़": "",
};

/** Rough Latin form of a word in any script (Devanagari transliterated, marks dropped). */
function latin(word: string): string {
  return [...word.normalize("NFC").toLowerCase()]
    .map((ch) => DEVANAGARI_LATIN[ch] ?? ch)
    .join("")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z]/g, "")
    .replace(/w/g, "v")
    .replace(/ph/g, "f")
    .replace(/(.)\1+/g, "$1");
}

/** First letter kept (vowel or not), later vowels dropped: "astra" → "astr", "jarvis" → "jrvs". */
export function nameKey(word: string): string {
  const plain = latin(word);
  if (!plain) return "";

  return plain[0] + [...plain.slice(1)].filter((ch) => !VOWELS.has(ch)).join("");
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;

    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }

  return row[b.length];
}

/** Where the name was heard: the words after it (maybe empty), or null when it wasn't said. */
export function findWakeName(transcript: string, name: string): { rest: string } | null {
  const target = nameKey(name);
  if (target.length < 2) return null;

  const words = transcript.split(/\s+/).filter(Boolean);
  // Small spelling differences only: 1 edit for short names, 2 for long ones.
  const allowed = target.length <= 3 ? 0 : target.length <= 5 ? 1 : 2;

  for (let i = 0; i < words.length; i++) {
    // A name may be heard as one word or split in two ("Jar vis").
    for (const span of [1, 2]) {
      if (i + span > words.length) continue;

      const key = nameKey(words.slice(i, i + span).join(""));

      // Same first sound (vowels count as one: "Astra" may be heard as "Estra").
      const sameStart = key[0] === target[0] || (VOWELS.has(key[0]) && VOWELS.has(target[0]));

      if (key && sameStart && distance(key, target) <= allowed) {
        return { rest: words.slice(i + span).join(" ").replace(/^[\s,.!?।]+/u, "") };
      }
    }
  }

  return null;
}
