import type { VoiceLanguage } from "@/store/voice.store";

/** Words used when reading amounts aloud. */
const WORDS = {
  en: {
    percent: "percent",
    plus: "plus",
    minus: "minus",
    currency: { $: "dollars", "₹": "rupees", "€": "euros", "£": "pounds" } as Record<string, string>,
    scale: { K: "thousand", M: "million", B: "billion", T: "trillion", L: "lakh", Cr: "crore" } as Record<string, string>,
    on: "on",
  },
  hi: {
    percent: "प्रतिशत",
    plus: "प्लस",
    minus: "माइनस",
    currency: { $: "डॉलर", "₹": "रुपये", "€": "यूरो", "£": "पाउंड" } as Record<string, string>,
    scale: { K: "हज़ार", M: "मिलियन", B: "बिलियन", T: "ट्रिलियन", L: "लाख", Cr: "करोड़" } as Record<string, string>,
    on: "",
  },
};

const signWord = (sign: string, words: (typeof WORDS)["en"]) =>
  sign === "+" ? `${words.plus} ` : sign === "-" || sign === "−" ? `${words.minus} ` : "";

/** Markdown → plain sentences: no code, links, URLs, list markers or emphasis. */
export function stripMarkdown(markdown: string): string {
  return (
    markdown
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`([^`]*)`/g, "$1")
      .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/^\s{0,3}#{1,6}\s+/gm, "")
      .replace(/^\s*>\s?/gm, "")
      .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/gm, "")
      .replace(/(\*\*|__)(.+?)\1/g, "$2")
      .replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,!?:;]|$)/g, "$1$2")
      .replace(/^\s*\|?[\s:-]+\|[\s|:-]*$/gm, "")
      .replace(/\|/g, ", ")
      .replace(/[▲▼↑↓→]/g, " ")
      // A line without its own full stop still needs a pause when read.
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => (/[.!?।:;]$/.test(line) ? line : `${line}.`))
      .join(" ")
  );
}

/**
 * Plain text that a speech engine reads naturally:
 * "$5.02T" → "5.02 trillion dollars", "+1.25%" → "plus 1.25 percent",
 * "₹2,901.50 (INR)" → "2901.50 rupees", "RELIANCE.NS" → "RELIANCE on NSE".
 */
export function toSpeakableText(markdown: string, language: VoiceLanguage): string {
  const words = language === "hi-IN" ? WORDS.hi : WORDS.en;

  return stripMarkdown(markdown)
    .replace(/\s*\((?:USD|INR|EUR|GBP)\)/g, "")
    .replace(
      /([+\-−]?)([$₹€£])\s?(\d[\d,]*(?:\.\d+)?)\s?(Cr|[KMBTL])?(?![\w])/g,
      (_match, sign: string, symbol: string, amount: string, scale?: string) =>
        [
          `${signWord(sign, words)}${amount.replace(/,/g, "")}`,
          scale ? words.scale[scale] : "",
          words.currency[symbol] ?? "",
        ]
          .filter(Boolean)
          .join(" "),
    )
    .replace(
      /([+\-−]?)(\d[\d,]*(?:\.\d+)?)\s?%/g,
      (_match, sign: string, amount: string) => `${signWord(sign, words)}${amount.replace(/,/g, "")} ${words.percent}`,
    )
    .replace(/\b([A-Z&]{1,15})\.(NS|BO)\b/g, (_match, base: string, exchange: string) =>
      [base, words.on, exchange === "NS" ? "NSE" : "BSE"].filter(Boolean).join(" "),
    )
    .replace(/\s*—\s*/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Splits text into pieces short enough that speech engines don't cut them off
 * (Chrome stops long utterances): whole sentences up to `max` characters,
 * a too-long sentence split at commas, then at spaces.
 */
export function splitForSpeech(text: string, max = 200): string[] {
  const sentences = text.match(/[^.!?।]+[.!?।]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = "";

  const push = (piece: string) => {
    if ((current + piece).length <= max) {
      current += piece;
      return;
    }

    if (current.trim()) chunks.push(current.trim());
    current = "";

    if (piece.length <= max) {
      current = piece;
      return;
    }

    // One long sentence: break at commas, then at spaces.
    for (const part of piece.split(/(?<=,)\s*/)) {
      if (part.length <= max) {
        if ((current + " " + part).length > max && current.trim()) {
          chunks.push(current.trim());
          current = "";
        }
        current += `${current ? " " : ""}${part}`;
        continue;
      }

      for (const word of part.split(/\s+/)) {
        if ((current + " " + word).length > max && current.trim()) {
          chunks.push(current.trim());
          current = "";
        }
        current += `${current ? " " : ""}${word}`;
      }
    }
  };

  sentences.forEach(push);
  if (current.trim()) chunks.push(current.trim());

  return chunks.filter(Boolean);
}
