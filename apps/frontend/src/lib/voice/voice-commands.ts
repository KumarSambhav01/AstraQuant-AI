import { ROUTES } from "@/constants/routes";

import { parseSpokenNumber } from "./spoken-number";

/** Forms the voice assistant can fill in (never save). */
export type VoiceFormKind = "transaction" | "alert" | "watchlist";

/** Details heard in the first sentence ("buy 10 Apple at 180"). Company is a search text, not a ticker yet. */
export interface VoiceFormSlots {
  company?: string;
  type?: "BUY" | "SELL";
  quantity?: string;
  price?: string;
  direction?: "above" | "below";
}

/**
 * Spoken commands (English and Hindi). Commands only navigate, look things up,
 * explain or prefill a form: nothing is added, changed or deleted by voice.
 * Anything that is not a command is a question for the assistant.
 */
export type VoiceCommand =
  | { kind: "navigate"; href: string; label: string }
  | { kind: "search"; query: string | null }
  | { kind: "explain" }
  | { kind: "voice-help"; on: boolean }
  | { kind: "form"; form: VoiceFormKind; slots: VoiceFormSlots }
  | { kind: "stop" }
  | { kind: "question"; text: string };

interface PageEntry {
  href: string;
  label: string;
  /** Lower-case words that name the page (English, Hindi in Devanagari, Hinglish). */
  names: string[];
}

const PAGES: PageEntry[] = [
  { href: ROUTES.home, label: "Overview", names: ["dashboard", "overview", "home", "होम", "डैशबोर्ड", "मुख्य पेज", "ओवरव्यू"] },
  { href: ROUTES.portfolio, label: "Portfolio", names: ["portfolio", "my portfolio", "holdings", "पोर्टफोलियो", "पोर्टफ़ोलियो", "मेरा पोर्टफोलियो"] },
  { href: ROUTES.markets, label: "Markets", names: ["markets", "market", "मार्केट", "बाज़ार", "बाजार", "मार्केट्स"] },
  { href: ROUTES.watchlist, label: "Watchlist", names: ["watchlist", "watch list", "वॉचलिस्ट", "वॉच लिस्ट"] },
  { href: ROUTES.news, label: "News", names: ["news", "न्यूज़", "न्यूज", "समाचार", "खबर", "ख़बरें", "खबरें"] },
  { href: ROUTES.research, label: "Research", names: ["research", "रिसर्च", "शोध"] },
  { href: ROUTES.documents, label: "Documents", names: ["documents", "document", "डॉक्यूमेंट", "डॉक्यूमेंट्स", "दस्तावेज़", "दस्तावेज"] },
  { href: ROUTES.copilot, label: "AI Copilot", names: ["copilot", "co-pilot", "co pilot", "कोपायलट", "को-पायलट"] },
  { href: ROUTES.alerts, label: "Alerts", names: ["alerts", "alert", "price alerts", "अलर्ट", "अलर्ट्स"] },
  { href: ROUTES.notifications, label: "Notifications", names: ["notifications", "notification", "नोटिफिकेशन", "सूचनाएं", "सूचना"] },
  { href: ROUTES.settings, label: "Settings", names: ["settings", "setting", "सेटिंग्स", "सेटिंग", "सेटिंग्ज़"] },
];

const OPEN_EN = /^(?:please\s+)?(?:open|go to|goto|show(?: me)?|take me to|navigate to|switch to|visit)\s+(?:the\s+|my\s+)?(.+?)(?:\s+page)?$/;
const SEARCH_EN = /^(?:please\s+)?(?:search(?: for)?|find|look up|lookup)(?:\s+(.+))?$/;
// Hindi: "पोर्टफोलियो खोलो", "मार्केट दिखाओ", "पोर्टफोलियो पर जाओ", "Apple सर्च करो", "Apple खोजो".
const OPEN_HI = /^(.+?)\s+(?:पेज\s+)?(?:पर\s+|में\s+)?(?:खोलो|खोलिए|खोलें|दिखाओ|दिखाइए|दिखाएं|जाओ|जाइए|चलो|ओपन करो|kholo|dikhao)$/;
const SEARCH_HI = /^(.+?)\s+(?:को\s+)?(?:सर्च करो|सर्च करें|सर्च कीजिए|खोजो|खोजें|ढूंढो|ढूंढें|search karo|khojo)$/;
const SEARCH_HI_PREFIX = /^(?:सर्च|खोजो|खोजें|ढूंढो)(?:\s+(.+))?$/;

const EXPLAIN = [
  /\b(?:explain|describe)\b.*\b(?:this|the|current)\s+(?:page|screen|tab)\b/,
  /\b(?:what(?:'s| is| does)?|tell me|help me)\b.*\b(?:this|the|current)\s+(?:page|screen|tab)\b/,
  /^(?:explain|explain this|explain me|what is this|what am i looking at|where am i)$/,
  /(?:इस|ये|यह)\s+(?:पेज|स्क्रीन|पन्ने)/,
  /पेज\s+(?:के बारे में|को)?\s*(?:बताओ|बताइए|समझाओ|समझाइए)/,
  /^(?:समझाओ|समझाइए|यह क्या है|ये क्या है)$/,
];

const VOICE_HELP_ON = /\b(?:turn on|switch on|enable|start)\s+(?:the\s+)?voice help\b|\bvoice help on\b|वॉइस हेल्प\s+(?:चालू|ऑन|शुरू)|आवाज़? (?:से )?मदद\s+(?:चालू|शुरू)/;
const VOICE_HELP_OFF = /\b(?:turn off|switch off|disable|stop)\s+(?:the\s+)?voice help\b|\bvoice help off\b|वॉइस हेल्प\s+(?:बंद|ऑफ)|आवाज़? (?:से )?मदद\s+बंद/;

const STOP = /^(?:stop|cancel|quiet|be quiet|shut up|never mind|nevermind|रुको|रुकिए|बंद करो|चुप|रहने दो|कैंसल)$/;

// Forms.
const WATCHLIST_ADD = /\b(?:add|put|follow|track)\b.*\bwatch ?list\b|\bwatch ?list\b.*\b(?:add)\b|(?:वॉचलिस्ट|वॉच लिस्ट)\s+में\s+(?:.+\s+)?(?:जोड़ो|जोड़ें|डालो|डालें|ऐड करो)|(?:जोड़ो|डालो).*(?:वॉचलिस्ट|वॉच लिस्ट)/;
const ALERT_ADD = /\b(?:set|create|add|make|new)\b.*\b(?:alert|alarm|reminder)\b|\b(?:alert|notify|tell) me when\b|\bprice alert\b|अलर्ट\s+(?:लगाओ|लगाएं|लगा दो|सेट करो|बनाओ)|(?:बताना|बताओ) जब/;
const TRANSACTION_ADD = /\b(?:add|record|enter|log|new)\b.*\b(?:transaction|trade)\b|\b(?:i\s+)?(?:bought|buy|sold|sell|purchased?)\b|(?:ट्रांजैक्शन|सौदा)\s+(?:जोड़ो|जोड़ें|लिखो|ऐड करो)|खरीद|बेच/;

const BUY = /\b(?:buy|bought|purchase|purchased)\b|खरीद/;
const SELL = /\b(?:sell|sold)\b|बेच/;
const ABOVE = /\b(?:above|over|rises?|goes up|crosses|reaches|hits|higher than|more than)\b|ऊपर|से ज़?्यादा|पार/;
const BELOW = /\b(?:below|under|falls?|drops?|goes down|lower than|less than)\b|नीचे|से कम|गिर/;

/** Words that are not part of a company name in a form sentence. */
const FORM_WORDS = new Set([
  "add", "put", "follow", "track", "to", "my", "the", "watchlist", "watch", "list", "in", "on", "into",
  "set", "create", "make", "new", "a", "an", "alert", "alarm", "reminder", "price", "for", "when", "if",
  "it", "goes", "go", "up", "down", "above", "over", "below", "under", "rises", "rise", "falls", "fall",
  "drops", "drop", "crosses", "reaches", "hits", "higher", "lower", "than", "more", "less", "notify", "tell", "me",
  "record", "enter", "log", "transaction", "trade", "i", "bought", "buy", "sold", "sell", "purchase", "purchased",
  "shares", "share", "of", "at", "rs", "rupees", "rupee", "dollars", "dollar", "each", "per", "please", "stock", "stocks",
  "and", "with", "is",
  "वॉचलिस्ट", "वॉच", "लिस्ट", "में", "जोड़ो", "जोड़ें", "डालो", "डालें", "ऐड", "करो", "अलर्ट", "लगाओ", "लगाएं", "लगा", "दो",
  "सेट", "बनाओ", "जब", "ऊपर", "नीचे", "से", "ज़्यादा", "ज्यादा", "कम", "जाए", "जाये", "हो", "पर", "के", "का", "की", "को",
  "शेयर", "शेयर्स", "खरीदे", "खरीदा", "खरीदो", "खरीदें", "बेचे", "बेचा", "बेचो", "बेचें", "मैंने", "ने", "रुपये", "रुपए",
  "डॉलर", "भाव", "दाम", "कीमत", "तो", "अगर", "मुझे", "दें", "देना", "दो", "कर", "दीजिए", "ट्रांजैक्शन", "सौदा", "लिखो", "बताना", "बताओ", "पार", "गिरे", "गिर", "मेरी", "मेरा", "मेरे",
  "दिए", "दिया", "लिए", "लिया", "बेच",
]);

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,!?।"“”]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findPage(name: string): PageEntry | null {
  const cleaned = normalise(name).replace(/\s+(?:page|पेज|tab)$/, "");

  return (
    PAGES.find((page) => page.names.includes(cleaned)) ??
    PAGES.find((page) => page.names.some((n) => cleaned.includes(n))) ??
    null
  );
}

/** A run of number words/digits in a sentence. */
const NUMBER_WORD = /^(?:[\d.,]+k?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|lakhs|crore|crores|million|point|[\u0900-\u097F]+)$/;

/** Finds numbers in order: each is a maximal run of words that parses as a number. */
function numbersIn(words: string[]): { value: string; start: number; end: number }[] {
  const found: { value: string; start: number; end: number }[] = [];
  let i = 0;

  while (i < words.length) {
    let best: { value: string; end: number } | null = null;

    for (let j = Math.min(words.length, i + 6); j > i; j--) {
      const slice = words.slice(i, j);
      // Form words ("शेयर") are never part of a number: "10 शेयर 180" is two numbers.
      if (!slice.every((w) => NUMBER_WORD.test(w) && !FORM_WORDS.has(w))) continue;

      const value = parseSpokenNumber(slice.join(" "));
      if (value !== null) {
        best = { value, end: j };
        break;
      }
    }

    if (best) {
      found.push({ value: best.value, start: i, end: best.end });
      i = best.end;
    } else {
      i++;
    }
  }

  return found;
}

/** Pulls whatever the first sentence already said (company, buy/sell, amounts, above/below). */
export function parseFormSlots(form: VoiceFormKind, spoken: string): VoiceFormSlots {
  const text = normalise(spoken).replace(/[₹$]/g, " ").replace(/\s+/g, " ");
  const words = text.split(" ").filter(Boolean);
  const slots: VoiceFormSlots = {};
  const numbers = form === "watchlist" ? [] : numbersIn(words);
  const used = new Set<number>();

  numbers.forEach(({ start, end }) => {
    for (let k = start; k < end; k++) used.add(k);
  });

  if (form === "transaction") {
    if (BUY.test(text)) slots.type = "BUY";
    else if (SELL.test(text)) slots.type = "SELL";

    // "10 shares … at 180" / "buy 10 apple at 180": a number right before "share(s)" is the quantity,
    // a number after "at/for/@/पर/भाव" is the price; otherwise first = quantity, second = price.
    for (const n of numbers) {
      const next = words[n.end] ?? "";
      const before = words[n.start - 1] ?? "";

      if (!slots.quantity && /^(?:shares?|शेयर|शेयर्स|units?)$/.test(next)) slots.quantity = n.value;
      else if (!slots.price && /^(?:at|for|@|पर|भाव|price|दाम)$/.test(before)) slots.price = n.value;
    }

    const rest = numbers.filter((n) => n.value !== slots.quantity && n.value !== slots.price);

    if (!slots.quantity && rest[0]) slots.quantity = rest.shift()!.value;
    if (!slots.price && rest[0]) slots.price = rest.shift()!.value;
  }

  if (form === "alert") {
    const above = ABOVE.test(text);
    const below = BELOW.test(text);

    if (above !== below) slots.direction = above ? "above" : "below";
    if (numbers.length === 1) slots.price = numbers[0].value;
  }

  const company = words
    .filter((word, index) => !used.has(index) && !FORM_WORDS.has(word))
    .join(" ")
    .trim();

  // A long leftover is probably not a name: ask for it instead of guessing.
  if (company && company.split(" ").length <= 4) slots.company = company;

  return slots;
}

/** Removes the assistant's name (and "hey"/"ok") said before a request: "Jarvis, open portfolio". */
export function stripAssistantName(spoken: string, name: string): string {
  const trimmed = spoken.trim();
  const target = name.trim().toLocaleLowerCase();
  if (!target) return trimmed;

  const lower = trimmed.toLocaleLowerCase();
  const greeting = /^(?:hey|hi|hello|ok|okay|हे|अरे|हाय|हेलो|ओके)[\s,]+/u;
  const withoutGreeting = lower.replace(greeting, "");
  const offset = lower.length - withoutGreeting.length;

  if (!withoutGreeting.startsWith(target)) return trimmed;

  const after = trimmed.slice(offset + target.length);

  // Only when the name is a word of its own ("Astra open…", not "Astral…").
  if (after && !/^[\s,.!?।:;-]/u.test(after)) return trimmed;

  return after.replace(/^[\s,.!?।:;-]+/u, "").trim();
}

function parseOne(spoken: string, text: string): VoiceCommand {

  if (!text) return { kind: "question", text: spoken.trim() };
  if (STOP.test(text)) return { kind: "stop" };
  if (VOICE_HELP_OFF.test(text)) return { kind: "voice-help", on: false };
  if (VOICE_HELP_ON.test(text)) return { kind: "voice-help", on: true };
  if (EXPLAIN.some((pattern) => pattern.test(text))) return { kind: "explain" };

  if (WATCHLIST_ADD.test(text)) return { kind: "form", form: "watchlist", slots: parseFormSlots("watchlist", text) };
  if (ALERT_ADD.test(text)) return { kind: "form", form: "alert", slots: parseFormSlots("alert", text) };

  const search = text.match(SEARCH_EN) ?? text.match(SEARCH_HI) ?? text.match(SEARCH_HI_PREFIX);
  if (search) return { kind: "search", query: search[1]?.trim() || null };

  const open = text.match(OPEN_EN) ?? text.match(OPEN_HI);
  if (open?.[1]) {
    const page = findPage(open[1]);
    if (page) return { kind: "navigate", href: page.href, label: page.label };
  }

  // A bare page name ("portfolio", "बाज़ार") works too.
  const page = PAGES.find((entry) => entry.names.includes(text));
  if (page) return { kind: "navigate", href: page.href, label: page.label };

  // Trades last: "should I buy Apple?" is a question, not a transaction.
  if (TRANSACTION_ADD.test(text) && !/\?|\b(?:should|can|could|would|why|what|when|how|is it)\b|क्या|चाहिए/.test(spoken.toLowerCase())) {
    return { kind: "form", form: "transaction", slots: parseFormSlots("transaction", text) };
  }

  return { kind: "question", text: spoken.trim() };
}

/**
 * Mixed Hindi and English: a hi-IN recogniser writes English words in
 * Devanagari ("ओपन सेटिंग्स") and people mix scripts ("Apple ke 10 shares
 * kharide"). Each sentence is also tried with those words mapped to one
 * language, so the same patterns match.
 */
const DEVANAGARI_ENGLISH: Record<string, string> = Object.fromEntries(
  (
    "ओपन:open शो:show मी:me गो:go टू:to एक्सप्लेन:explain दिस:this द:the पेज:page स्क्रीन:screen सर्च:search " +
    "फाइंड:find फॉर:for ऐड:add माय:my वॉचलिस्ट:watchlist पोर्टफोलियो:portfolio सेटिंग्स:settings सेटिंग:settings " +
    "मार्केट:market मार्केट्स:markets न्यूज़:news न्यूज:news अलर्ट:alert अलर्ट्स:alerts रिसर्च:research कोपायलट:copilot " +
    "डॉक्यूमेंट्स:documents डॉक्यूमेंट:documents नोटिफिकेशंस:notifications नोटिफिकेशन:notifications बाय:buy बॉट:bought " +
    "सेल:sell सोल्ड:sold शेयर्स:shares शेयर:shares एट:at अबव:above बिलो:below सेट:set व्हेन:when गोज़:goes अप:up " +
    "डाउन:down इट:it आई:i स्टॉप:stop कैंसल:cancel वॉट:what व्हाट:what इज:is होम:home डैशबोर्ड:dashboard वॉइस:voice " +
    "हेल्प:help ऑन:on ऑफ:off टर्न:turn प्राइस:price"
  )
    .split(" ")
    .map((pair) => pair.split(":")),
);
const LATIN_HINDI: Record<string, string> = Object.fromEntries(
  (
    "kholo:खोलो kholiye:खोलिए dikhao:दिखाओ jao:जाओ chalo:चलो khojo:खोजो dhundo:ढूंढो karo:करो kharido:खरीदो " +
    "kharide:खरीदे kharida:खरीदा khareede:खरीदे becho:बेचो beche:बेचे becha:बेचा lagao:लगाओ jodo:जोड़ो daalo:डालो " +
    "dalo:डालो samjhao:समझाओ batao:बताओ ke:के ka:का ki:की ko:को mein:में pe:पर par:पर upar:ऊपर neeche:नीचे niche:नीचे " +
    "jab:जब se:से zyada:ज़्यादा jyada:ज़्यादा kam:कम is:इस ye:ये yeh:यह page:पेज mera:मेरा meri:मेरी maine:मैंने " +
    "shares:शेयर share:शेयर rupaye:रुपये rupees:रुपये alert:अलर्ट watchlist:वॉचलिस्ट search:सर्च ruko:रुको band:बंद " +
    "voice:वॉइस help:हेल्प chalu:चालू portfolio:पोर्टफोलियो bech:बेच diye:दिए diya:दिया liye:लिए liya:लिया " +
    "jaye:जाए jaaye:जाए toh:तो agar:अगर"
  )
    .split(" ")
    .map((pair) => pair.split(":")),
);

const mapWords = (text: string, table: Record<string, string>) =>
  text
    .split(" ")
    .map((word) => table[word] ?? word)
    .join(" ");

/** Turns one spoken sentence (English, Hindi or a mix) into a safe action. */
export function parseVoiceCommand(spoken: string): VoiceCommand {
  const text = normalise(spoken);
  const variants = [text, mapWords(text, LATIN_HINDI), mapWords(text, DEVANAGARI_ENGLISH)];
  let first: VoiceCommand | null = null;

  for (const variant of new Set(variants)) {
    const command = parseOne(spoken, variant);

    if (command.kind !== "question") return command;
    first ??= command;
  }

  return first ?? { kind: "question", text: spoken.trim() };
}

export const VOICE_COMMAND_EXAMPLES = [
  "Open portfolio",
  "Explain this page",
  "Search Apple",
  "पोर्टफोलियो खोलो",
  "Reliance सर्च करो",
] as const;
