import type { VoiceLanguage } from "@/store/voice.store";

/**
 * The one fixed Hindi translation file for everything voice help speaks
 * (no AI calls): navigation, buttons, form fields, validation errors, the
 * welcome, the tour and the login/register instructions. Simple everyday
 * Hindi; symbols, numbers and company names are copied unchanged. A missing
 * translation falls back to English (read with an English voice).
 */

export interface Bilingual {
  en: string;
  /** null = no translation: English is used. */
  hi: string | null;
}

// ------------------------------------------------------------ fixed phrases

/** Keys are English UI text, matched case-insensitively after trimming. */
const PHRASES: Record<string, string> = {
  // Navigation
  overview: "ओवरव्यू",
  dashboard: "डैशबोर्ड",
  markets: "मार्केट्स",
  portfolio: "पोर्टफोलियो",
  watchlist: "वॉचलिस्ट",
  news: "न्यूज़",
  research: "रिसर्च",
  documents: "डॉक्यूमेंट्स",
  alerts: "अलर्ट",
  notifications: "नोटिफिकेशन",
  "ai copilot": "AI कोपायलट",
  copilot: "कोपायलट",
  settings: "सेटिंग्स",
  more: "और",
  main: "मुख्य मेन्यू",
  "open menu": "मेन्यू खोलें",
  menu: "मेन्यू",
  help: "मदद",
  "help & tour": "मदद और टूर",
  "log out": "लॉग आउट",
  "search companies": "कंपनी खोजें",
  "search companies by name or symbol": "नाम या सिंबल से कंपनी खोजें",
  search: "खोजें",
  "search stocks": "शेयर खोजें",
  "display currency": "दिखाने की करेंसी",
  currency: "करेंसी",
  "collapse sidebar": "साइड मेन्यू छोटा करें",
  "expand sidebar": "साइड मेन्यू बड़ा करें",
  "voice command": "आवाज़ से कमांड",
  "stop listening": "सुनना बंद करें",
  "dictate a message": "संदेश बोलकर लिखें",

  // Buttons
  save: "सेव करें",
  "save transaction": "सौदा सेव करें",
  "add transaction": "सौदा जोड़ें",
  "create alert": "अलर्ट बनाएं",
  "set price alert": "प्राइस अलर्ट लगाएं",
  "add to watchlist": "वॉचलिस्ट में जोड़ें",
  "remove from watchlist": "वॉचलिस्ट से हटाएं",
  "log in": "लॉग इन करें",
  "create account": "खाता बनाएं",
  "save name": "नाम सेव करें",
  "change password": "पासवर्ड बदलें",
  "update password": "पासवर्ड बदलें",
  cancel: "रद्द करें",
  close: "बंद करें",
  delete: "हटाएं",
  remove: "हटाएं",
  next: "आगे",
  back: "पीछे",
  skip: "छोड़ें",
  done: "हो गया",
  start: "शुरू करें",
  stop: "रोकें",
  replay: "फिर से सुनें",
  "ask again": "फिर से पूछें",
  "open in copilot": "कोपायलट में खोलें",
  "tap to listen": "सुनने के लिए दबाएं",
  listen: "सुनें",
  "play sample": "नमूना सुनें",
  pause: "रोकें",
  resume: "फिर चलाएं",
  refresh: "ताज़ा करें",
  "try again": "फिर कोशिश करें",
  retry: "फिर कोशिश करें",
  "load more": "और देखें",
  "mark all read": "सब पढ़ा हुआ करें",
  "mark as read": "पढ़ा हुआ करें",
  "explain this page": "इस पेज को समझाएं",
  "generate ai brief": "AI सारांश बनाएं",
  "ask about this document": "इस डॉक्यूमेंट के बारे में पूछें",
  upload: "अपलोड करें",
  "new conversation": "नई बातचीत",
  send: "भेजें",
  "send message": "संदेश भेजें",
  "take a 1-minute tour": "एक मिनट का टूर लें",
  "replay tour": "टूर फिर से देखें",
  "show checklist": "चेकलिस्ट दिखाएं",
  "answer by voice": "बोलकर जवाब दें",
  "done speaking": "बोलना ख़त्म",
  "stop voice": "आवाज़ बंद करें",
  "stop filling by voice": "आवाज़ से भरना बंद करें",
  "show password": "पासवर्ड दिखाएं",
  "hide password": "पासवर्ड छिपाएं",
  "listen to instructions": "निर्देश सुनें",
  "say your name": "अपना नाम बोलें",
  "say your email": "अपना ईमेल बोलें",
  "say a name": "कोई नाम बोलें",
  "say the assistant's name": "असिस्टेंट का नाम बोलें",
  buy: "ख़रीदें",
  sell: "बेचें",
  "rises to or above": "इतना या उससे ऊपर जाए",
  "falls to or below": "इतना या उससे नीचे आए",
  light: "हल्का रंग",
  dark: "गहरा रंग",
  system: "डिवाइस जैसा",
  "start with sound / आवाज़ के साथ शुरू करें": "आवाज़ के साथ शुरू करें",
  "skip / छोड़ें": "छोड़ें",
  "yes, help me by voice": "हां, आवाज़ से मदद करें",
  "no, thanks": "नहीं, धन्यवाद",
  "voice help": "वॉइस हेल्प",
  "speak answers automatically": "जवाब अपने आप बोलें",

  // Form fields
  symbol: "सिंबल",
  "stock symbol": "शेयर का सिंबल",
  "add a symbol, e.g. aapl": "सिंबल जोड़ें, जैसे AAPL",
  quantity: "शेयरों की संख्या",
  price: "कीमत",
  "price per share": "एक शेयर की कीमत",
  fees: "फ़ीस",
  "date and time": "तारीख़ और समय",
  date: "तारीख़",
  "notes (optional)": "नोट (ज़रूरी नहीं)",
  notes: "नोट",
  "transaction type": "सौदे का प्रकार",
  type: "प्रकार",
  "target price": "लक्ष्य कीमत",
  "alert when the price": "कीमत कब होने पर अलर्ट",
  "current price": "अभी की कीमत",
  email: "ईमेल",
  password: "पासवर्ड",
  "full name": "पूरा नाम",
  "confirm password": "पासवर्ड दोबारा लिखें",
  "current password": "अभी का पासवर्ड",
  "new password": "नया पासवर्ड",
  "confirm new password": "नया पासवर्ड दोबारा लिखें",
  "assistant name": "असिस्टेंट का नाम",
  language: "भाषा",
  "reading speed": "पढ़ने की रफ़्तार",
  "message ai copilot": "AI कोपायलट को संदेश",

  // Validation errors
  "enter a stock symbol": "शेयर का सिंबल लिखें",
  "symbol must be at most 20 characters": "सिंबल 20 अक्षरों से ज़्यादा नहीं हो सकता",
  'symbols use only letters, digits, ".", "&" or "-"': "सिंबल में सिर्फ़ अक्षर, अंक, बिंदु, & या - हो सकते हैं",
  "enter the quantity": "शेयरों की संख्या बताएं",
  "enter the price": "कीमत बताएं",
  "enter a target price": "लक्ष्य कीमत बताएं",
  "enter the trade date and time": "सौदे की तारीख़ और समय लिखें",
  "enter a valid date": "सही तारीख़ लिखें",
  "the trade date cannot be in the future": "सौदे की तारीख़ आगे की नहीं हो सकती",
  "notes must be at most 500 characters": "नोट 500 अक्षरों से ज़्यादा नहीं हो सकता",
  "email is required": "ईमेल ज़रूरी है",
  "enter a valid email address": "सही ईमेल पता लिखें",
  "password is required": "पासवर्ड ज़रूरी है",
  "password must be at least 8 characters": "पासवर्ड कम से कम 8 अक्षरों का हो",
  "password must be at most 128 characters": "पासवर्ड 128 अक्षरों से ज़्यादा नहीं हो सकता",
  "passwords do not match": "दोनों पासवर्ड एक जैसे नहीं हैं",
  "confirm your password": "पासवर्ड दोबारा लिखें",
  "confirm your new password": "नया पासवर्ड दोबारा लिखें",
  "enter your current password": "अभी का पासवर्ड लिखें",
  "new password must be different from the current one": "नया पासवर्ड पुराने से अलग होना चाहिए",
  "name must be at least 2 characters": "नाम कम से कम 2 अक्षरों का हो",
  "name must be at most 100 characters": "नाम 100 अक्षरों से ज़्यादा नहीं हो सकता",
  "use 2–20 letters (any language), without spaces, digits or symbols":
    "2 से 20 अक्षर इस्तेमाल करें, किसी भी भाषा में, बिना स्पेस, अंक या निशान के",
  "use 2–20 letters": "2 से 20 अक्षर इस्तेमाल करें",
  "type a question first": "पहले सवाल लिखें",
  "enter a company name or symbol": "कंपनी का नाम या सिंबल लिखें",
  "invalid email or password": "ईमेल या पासवर्ड ग़लत है",
  "too many requests. please try again later.": "बहुत ज़्यादा कोशिशें हुईं। थोड़ी देर बाद फिर कोशिश करें।",
};

/** Field names inside the generic decimal messages ("Quantity must be greater than 0"). */
const FIELD_NAMES: Record<string, string> = {
  quantity: "शेयरों की संख्या",
  price: "कीमत",
  "target price": "लक्ष्य कीमत",
  fees: "फ़ीस",
};

const field = (name: string) => FIELD_NAMES[name.toLowerCase()] ?? null;

/** Messages with values in them. Captured symbols and numbers are copied unchanged. */
const PATTERNS: [RegExp, (m: RegExpMatchArray) => string | null][] = [
  [/^(.+) must be greater than 0$/i, (m) => (field(m[1]) ? `${field(m[1])} 0 से ज़्यादा होनी चाहिए` : null)],
  [
    /^(.+) must be a number with at most (\d+) decimal places$/i,
    (m) => (field(m[1]) ? `${field(m[1])} एक संख्या हो, दशमलव के बाद ज़्यादा से ज़्यादा ${m[2]} अंक` : null),
  ],
  [/^(\S+) is already in your watchlist$/i, (m) => `${m[1]} पहले से आपकी वॉचलिस्ट में है`],
  [/^(\S+) added to your watchlist\.?$/i, (m) => `${m[1]} आपकी वॉचलिस्ट में जुड़ गया`],
  [/^unknown stock symbol:?\s*(\S*)/i, (m) => `यह शेयर सिंबल नहीं मिला ${m[1] ?? ""}`.trim()],
  [/^(?:cannot sell|insufficient)/i, () => "आपके पास बेचने के लिए इतने शेयर नहीं हैं"],
  [/^talk to (.+)$/i, (m) => `${m[1]} से बात करें`],
  [/^stop (.+) and speak$/i, (m) => `${m[1]} को रोकें और बोलें`],
  [/^close (.+)$/i, (m) => (PHRASES[m[1].toLowerCase()] ? null : `${m[1]} बंद करें`)],
  [/^step (\d+) of (\d+)$/i, (m) => `${m[2]} में से कदम ${m[1]}`],
  // "Price per share (USD)", "Fees (INR, optional)", "Target price (USD)"
  [
    /^(.+?) \(([A-Z]{3})(, optional)?\)$/,
    (m) => {
      const base = PHRASES[m[1].toLowerCase()];

      return base ? `${base} (${m[2]}${m[3] ? ", ज़रूरी नहीं" : ""})` : null;
    },
  ],
];

/** Hindi for an English UI text, or null when there is no translation. */
export function toHindi(english: string): string | null {
  const text = english.replace(/\s+/g, " ").trim();
  if (!text) return null;

  const exact = PHRASES[text.toLowerCase()] ?? PHRASES[text.toLowerCase().replace(/[.!]$/, "")];
  if (exact) return exact;

  for (const [pattern, translate] of PATTERNS) {
    const match = text.match(pattern);

    if (match) {
      const result = translate(match);
      if (result) return result;
    }
  }

  return null;
}

/** An English text with its Hindi, if the file has one. */
export const bilingual = (english: string): Bilingual => ({ en: english, hi: toHindi(english) });

/**
 * What to say for a text in the chosen voice language: Hindi with a Hindi
 * voice when translated, otherwise the English with an English voice.
 */
export function speechFor(text: Bilingual, language: VoiceLanguage): { text: string; language: VoiceLanguage } {
  if (language !== "hi-IN") return { text: text.en, language };

  return text.hi ? { text: text.hi, language } : { text: text.en, language: "en-IN" };
}

// ------------------------------------------------------- longer fixed texts

/** First-login welcome: the text read at each step (and shown under the English). */
export const WELCOME_TEXT = {
  intro: {
    en: "Let's set up your voice assistant. It can talk to you and listen to you.",
    hi: "आइए आपका वॉइस असिस्टेंट तैयार करें। यह आपसे बात कर सकता है और आपकी बात सुन सकता है।",
  },
  start: { en: "Start with sound", hi: "आवाज़ के साथ शुरू करें" },
  languageTitle: { en: "Choose a language", hi: "भाषा चुनें" },
  language: {
    en: "Welcome to AstraQuant. Which language should I speak? Tap English or Hindi.",
    hi: "AstraQuant में आपका स्वागत है। मैं किस भाषा में बोलूं? English या हिन्दी दबाएं।",
  },
  nameTitle: { en: "Name your assistant", hi: "असिस्टेंट का नाम रखें" },
  nameHint: { en: "2–20 letters, any language.", hi: "2–20 अक्षर, किसी भी भाषा में।" },
  name: (name: string) => ({
    en: `I am your voice assistant. My name is ${name}. You can give me another name: type it, or tap the mic and say it. Then tap Next.`,
    hi: `मैं आपका वॉइस असिस्टेंट हूं। मेरा नाम ${name} है। आप मेरा नया नाम रख सकते हैं: लिखें, या माइक दबाकर बोलें। फिर आगे दबाएं।`,
  }),
  next: { en: "Next", hi: "आगे" },
  helpTitle: { en: "Do you want voice help?", hi: "क्या आप आवाज़ से मदद चाहते हैं?" },
  help: {
    en: "Do you want voice help? I will read each page and every button you touch, and make text bigger.",
    hi: "क्या आप आवाज़ से मदद चाहते हैं? मैं हर पेज और आपका छुआ हर बटन पढ़ूंगा, और अक्षर बड़े कर दूंगा।",
  },
  helpHint: {
    en: "Pages and buttons are read aloud, with bigger text. You can change this in Settings.",
    hi: "पेज और बटन पढ़कर सुनाए जाएंगे, अक्षर बड़े होंगे। इसे सेटिंग्स में बदल सकते हैं।",
  },
  yes: { en: "Yes, help me by voice", hi: "हां, आवाज़ से मदद करें" },
  no: { en: "No, thanks", hi: "नहीं, धन्यवाद" },
  skip: { en: "Skip", hi: "छोड़ें" },
  done: (name: string) => ({
    en: `All set. I'm ${name}. Tap the round mic button at the bottom any time to talk to me.`,
    hi: `सब तैयार है। मैं ${name} हूं। मुझसे बात करने के लिए नीचे गोल माइक बटन कभी भी दबाएं।`,
  }),
} as const;

/** Guided tour, by step id (titles and one sentence each). */
export const TOUR_HINDI: Record<string, { title: string; body: string }> = {
  search: {
    title: "खोज",
    body: "अमेरिकी शेयर और भारत के NSE (.NS) या BSE (.BO) शेयर नाम या टिकर से खोजें, फिर उन्हें वॉचलिस्ट में जोड़ें।",
  },
  portfolio: {
    title: "पोर्टफोलियो और जोखिम",
    body: "अपने सौदे लिखें और कुल कीमत, फायदा और नुकसान देखें। जोखिम टैब सबसे बड़ा शेयर, एक जगह पैसा और बाज़ार गिरने का अंदाज़ा दिखाता है।",
  },
  currency: { title: "करेंसी", body: "हर रकम रुपये, डॉलर या किसी और करेंसी में, आज के रेट से देखें।" },
  research: {
    title: "रिसर्च",
    body: "किसी अमेरिकी कंपनी के आंकड़े, विश्लेषकों की राय और मिलती-जुलती कंपनियां देखें, और आसान शब्दों में छोटा AI सार पाएं।",
  },
  alerts: {
    title: "कीमत अलर्ट",
    body: "जब कोई शेयर आपकी कीमत से ऊपर या नीचे जाए, एक सूचना पाएं। किसी भी शेयर के पेज से अलर्ट लगाएं।",
  },
  copilot: {
    title: "AI कोपायलट",
    body: "बाज़ार, अपने पोर्टफोलियो और जोखिम के बारे में पूछें, या डॉक्यूमेंट्स में PDF डालकर उसके बारे में पूछें।",
  },
  voice: {
    title: "आवाज़",
    body: "गोले को दबाकर हिंदी या अंग्रेज़ी में बोलें: “पोर्टफोलियो खोलो”, “इस पेज को समझाओ”, या फॉर्म भरने के लिए “मैंने Apple के 10 शेयर 180 पर खरीदे”। Save हमेशा आप दबाएं।",
  },
  "voice-settings": {
    title: "नाम और बिना हाथ लगाए",
    body: "सेटिंग्स → आवाज़ में असिस्टेंट का नाम रखें, ऑटो, अंग्रेज़ी या हिंदी चुनें, और चाहें तो “नाम लेने पर जवाब दो” चालू करें।",
  },
};

export const TOUR_OFFER = {
  en: "Would you like a one-minute tour of the app? Tap Take a tour, or Skip.",
  hi: "क्या आप ऐप का एक मिनट का टूर लेना चाहेंगे? टूर लें या छोड़ें दबाएं।",
};

/** Login and register instructions (fixed text). Passwords are typed, never spoken. */
export const AUTH_INSTRUCTIONS: Record<"login" | "register", { en: string; hi: string }> = {
  login: {
    en: "Log in to AstraQuant. First, the email box: type your email, or tap the mic next to it and say it. I will read it back. Then type your password. For your safety, the password is never spoken or read aloud. Then tap Log in.",
    hi: "AstraQuant में लॉग इन करें। पहले ईमेल का बॉक्स: अपना ईमेल लिखें, या उसके पास वाला माइक दबाकर बोलें। मैं उसे दोहराऊंगा। फिर अपना पासवर्ड टाइप करें। आपकी सुरक्षा के लिए पासवर्ड कभी बोला या सुनाया नहीं जाता। फिर लॉग इन दबाएं।",
  },
  register: {
    en: "Create your account. First, your full name: type it, or tap the mic next to it and say it. Next, your email, the same way. I will read each one back. Then type a password of at least 8 characters, and type it again below. For your safety, the password is never spoken or read aloud. Then tap Create account.",
    hi: "अपना खाता बनाएं। पहले अपना पूरा नाम: लिखें, या उसके पास वाला माइक दबाकर बोलें। फिर अपना ईमेल, उसी तरह। मैं हर एक को दोहराऊंगा। फिर कम से कम 8 अक्षरों का पासवर्ड टाइप करें, और नीचे फिर से टाइप करें। आपकी सुरक्षा के लिए पासवर्ड कभी बोला या सुनाया नहीं जाता। फिर खाता बनाएं दबाएं।",
  },
};

/** Fixed sentences of the voice form filler. */
export const FORM_TEXT = {
  sorry: (heard: string) => ({
    en: `Sorry, I didn't understand “${heard}”.`,
    hi: `माफ़ कीजिए, “${heard}” समझ नहीं आया।`,
  }),
  typeInstead: { en: "Please type it in the form instead.", hi: "कृपया इसे फॉर्म में टाइप करें।" },
  checkAndSave: {
    en: "Please check it, then tap the big Save button. I will not save it for you.",
    hi: "कृपया जांच लें, फिर बड़ा Save बटन ख़ुद दबाएं। मैं इसे सेव नहीं करूंगा।",
  },
} as const;
