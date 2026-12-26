/**
 * Spoken numbers (English and Hindi) → decimal strings, without floating
 * point: "two hundred and fifty" → "250", "दो सौ पचास" → "250",
 * "ten point five" → "10.5", "डेढ़ लाख" → "150000", "₹2,901.50" → "2901.5".
 * Returns null when any word is not understood, so the caller asks again
 * instead of guessing.
 */

/** Exact decimal: value = int / 10^scale. */
interface Exact {
  int: bigint;
  scale: number;
}

const big = (value: number | string) => BigInt(value);
const TEN = big(10);
const pow10 = (n: number) => {
  let result = big(1);
  for (let i = 0; i < n; i++) result *= TEN;
  return result;
};

const align = (a: Exact, b: Exact): [bigint, bigint, number] => {
  const scale = Math.max(a.scale, b.scale);

  return [a.int * pow10(scale - a.scale), b.int * pow10(scale - b.scale), scale];
};

const add = (a: Exact, b: Exact): Exact => {
  const [x, y, scale] = align(a, b);

  return { int: x + y, scale };
};

const mul = (a: Exact, b: Exact): Exact => ({ int: a.int * b.int, scale: a.scale + b.scale });

const ZERO: Exact = { int: big(0), scale: 0 };

function fromDigits(text: string): Exact | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;

  const fraction = match[2] ?? "";

  return { int: big(`${match[1]}${fraction}`), scale: fraction.length };
}

function toDecimalString({ int, scale }: Exact): string {
  const negative = int < big(0);
  const digits = (negative ? -int : int).toString().padStart(scale + 1, "0");
  const whole = scale ? digits.slice(0, -scale) : digits;
  const fraction = scale ? digits.slice(-scale).replace(/0+$/, "") : "";

  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

const EN_UNITS: Record<string, number> = {
  zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90, a: 1, an: 1,
};

// Hindi numbers 0–99 are irregular, so each has its own word (common spellings).
const HI_0_99 = [
  "शून्य", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात", "आठ", "नौ",
  "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस",
  "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस", "उनतीस",
  "तीस", "इकतीस", "बत्तीस", "तैंतीस", "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस",
  "चालीस", "इकतालीस", "बयालीस", "तैंतालीस", "चवालीस", "पैंतालीस", "छियालीस", "सैंतालीस", "अड़तालीस", "उनचास",
  "पचास", "इक्यावन", "बावन", "तिरेपन", "चौवन", "पचपन", "छप्पन", "सत्तावन", "अट्ठावन", "उनसठ",
  "साठ", "इकसठ", "बासठ", "तिरेसठ", "चौंसठ", "पैंसठ", "छियासठ", "सड़सठ", "अड़सठ", "उनहत्तर",
  "सत्तर", "इकहत्तर", "बहत्तर", "तिहत्तर", "चौहत्तर", "पचहत्तर", "छिहत्तर", "सतहत्तर", "अठहत्तर", "उन्यासी",
  "अस्सी", "इक्यासी", "बयासी", "तिरासी", "चौरासी", "पचासी", "छियासी", "सत्तासी", "अट्ठासी", "नवासी",
  "नब्बे", "इक्यानबे", "बानबे", "तिरानबे", "चौरानबे", "पचानबे", "छियानबे", "सत्तानबे", "अट्ठानबे", "निन्यानबे",
];

const HI_UNITS: Record<string, number> = Object.fromEntries(HI_0_99.map((word, i) => [word, i]));
Object.assign(HI_UNITS, { "पाँच": 5, "छः": 6, "छे": 6, "नो": 9, "पन्द्रह": 15, "अठ्ठाईस": 28 });

/** Multipliers. Hundred multiplies the current group; the rest close it. */
const HUNDRED = new Set(["hundred", "सौ"]);
const LARGE: Record<string, number> = {
  thousand: 1_000, "हज़ार": 1_000, "हजार": 1_000,
  lakh: 100_000, lakhs: 100_000, lac: 100_000, "लाख": 100_000,
  million: 1_000_000,
  crore: 10_000_000, crores: 10_000_000, "करोड़": 10_000_000, "करोड": 10_000_000,
  billion: 1_000_000_000,
};
const POINT = new Set(["point", "dot", "decimal", "दशमलव", "पॉइंट", "प्वाइंट"]);
/** Fractions said before a number: "डेढ़" 1.5, "ढाई" 2.5, "साढ़े तीन" 3.5, "सवा दो" 2.25. */
const HI_FRACTIONS: Record<string, Exact> = {
  "डेढ़": { int: big(15), scale: 1 },
  "डेढ": { int: big(15), scale: 1 },
  "ढाई": { int: big(25), scale: 1 },
  "आधा": { int: big(5), scale: 1 },
};
const HI_PLUS = { "साढ़े": { int: big(5), scale: 1 }, "साढे": { int: big(5), scale: 1 }, "सवा": { int: big(25), scale: 2 } } as Record<string, Exact>;

/** Words that may sit next to a number and mean nothing for its value. */
const FILLERS = new Set([
  "and", "rs", "rupees", "rupee", "inr", "dollars", "dollar", "usd", "bucks", "shares", "share", "units", "unit",
  "only", "about", "around", "at", "of", "per", "each", "is", "it", "price", "the", "₹", "$",
  "रुपये", "रुपए", "रुपया", "रुपय", "डॉलर", "शेयर", "शेयर्स", "का", "के", "की", "पर", "है", "रु",
]);

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

function normalise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/[₹$]/g, " ")
    .replace(/[?!,।"“”]/g, " ")
    .replace(/(\d)\s*(k)\b/g, "$1 thousand")
    .replace(/-/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/\.$/, ""))
    .filter(Boolean);
}

/** Parses the whole text as one number (a few filler words allowed). */
export function parseSpokenNumber(text: string): string | null {
  const words = normalise(text).filter((w) => !FILLERS.has(w));
  if (words.length === 0) return null;

  let total = ZERO;
  let group: Exact | null = null;
  let pendingPlus: Exact | null = null;
  let fraction: string | null = null;
  let sawNumber = false;

  const unit = (value: Exact) => {
    const withPlus = pendingPlus ? add(value, pendingPlus) : value;
    pendingPlus = null;
    group = group ? add(group, withPlus) : withPlus;
    sawNumber = true;
  };

  for (let i = 0; i < words.length; i++) {
    const word = words[i];

    if (fraction !== null) {
      // After "point": single digits ("two point five six") or digit strings.
      const digit = EN_UNITS[word] ?? HI_UNITS[word];

      if (/^\d+$/.test(word)) fraction += word;
      else if (digit !== undefined && digit < 10 && word !== "a" && word !== "an") fraction += String(digit);
      else return null;
      continue;
    }

    const digits = fromDigits(word);
    if (digits) {
      unit(digits);
      continue;
    }

    if (POINT.has(word)) {
      if (!sawNumber) group = ZERO;
      fraction = "";
      continue;
    }

    const small = EN_UNITS[word] ?? HI_UNITS[word];
    if (small !== undefined) {
      unit({ int: big(small), scale: 0 });
      continue;
    }

    if (HI_FRACTIONS[word]) {
      unit(HI_FRACTIONS[word]);
      continue;
    }

    if (HI_PLUS[word]) {
      pendingPlus = HI_PLUS[word];
      continue;
    }

    if (HUNDRED.has(word)) {
      group = mul(group ?? { int: big(1), scale: 0 }, { int: big(100), scale: 0 });
      sawNumber = true;
      continue;
    }

    if (LARGE[word] !== undefined) {
      total = add(total, mul(group ?? { int: big(1), scale: 0 }, { int: big(LARGE[word]), scale: 0 }));
      group = null;
      sawNumber = true;
      continue;
    }

    return null;
  }

  if (!sawNumber || pendingPlus) return null;

  let value = group ? add(total, group) : total;

  if (fraction !== null) {
    if (!fraction) return null;
    value = add(value, { int: big(fraction), scale: fraction.length });
  }

  return toDecimalString(value);
}
