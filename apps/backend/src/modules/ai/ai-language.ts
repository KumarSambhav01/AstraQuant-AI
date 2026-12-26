import { AiReplyLanguage, type ConcreteReplyLanguage } from './ai.constants';

/**
 * Reply-language detection for "Auto". Browsers in Auto listen with hi-IN,
 * so English speech often arrives written in Devanagari ("व्हाट इज माय
 * पोर्टफोलियो") and Hindi may arrive in Latin letters ("mera portfolio kaisa
 * hai"). The words decide, not the script: English in Devanagari counts as
 * English, Hindi in Latin letters counts as Hindi.
 */

/** Hindi words in Devanagari (mostly grammar words, which carry the language). */
const HINDI_DEVANAGARI = new Set([
  'है', 'हैं', 'क्या', 'कैसे', 'कैसा', 'कैसी', 'कितना', 'कितने', 'कितनी', 'मेरा', 'मेरी', 'मेरे', 'मुझे',
  'का', 'की', 'के', 'को', 'में', 'से', 'पर', 'और', 'यह', 'ये', 'वह', 'वो', 'आज', 'कल', 'बताओ', 'बताइए',
  'बताएं', 'दिखाओ', 'खोलो', 'करो', 'करें', 'कीजिए', 'चाहिए', 'नहीं', 'हां', 'अभी', 'क्यों', 'कब', 'कौन',
  'कौनसा', 'था', 'थी', 'हुआ', 'गया', 'रहा', 'रही', 'अगर', 'तो', 'भी', 'सब', 'बहुत', 'कुछ', 'समझाओ',
  'खरीदूं', 'बेचूं', 'शेयरों', 'आप', 'मैं', 'हम', 'अपना', 'अपने', 'वाला', 'लिए', 'जोड़ो', 'लगाओ', 'खरीदे',
  'बेचे', 'ऊपर', 'नीचे', 'सकता', 'सकते', 'होगा', 'हूं', 'हो',
]);

/** English words as a hi-IN recogniser writes them in Devanagari. */
const ENGLISH_DEVANAGARI = new Set([
  'व्हाट', 'वॉट', 'इज', 'इज़', 'द', 'माय', 'हाउ', 'मच', 'मेनी', 'शो', 'ओपन', 'टेल', 'मी', 'अबाउट', 'दिस',
  'देट', 'दैट', 'एक्सप्लेन', 'प्लीज़', 'प्लीज', 'कैन', 'यू', 'डू', 'डज', 'आर', 'वेयर', 'व्हेन', 'व्हाई', 'हू',
  'विच', 'गिव', 'सर्च', 'फाइंड', 'गो', 'टू', 'ऑफ', 'इन', 'ऑन', 'एंड', 'विद', 'फॉर', 'इट', 'आई', 'वी', 'बाय',
  'सेल', 'ऐड', 'टुडे', 'वैल्यू', 'प्राइस', 'स्टॉक', 'स्टॉक्स', 'हैव', 'हैज', 'डिड', 'वाज़', 'वॉज', 'शुड', 'वुड',
  'कुड', 'विल', 'नाउ', 'लेटेस्ट', 'अप', 'डाउन', 'लास्ट', 'नेक्स्ट', 'बेस्ट', 'गुड', 'ओके', 'हेलो', 'थैंक्स',
  'थैंक', 'सेट', 'शेयर्स', 'टेन', 'अबव', 'बिलो', 'वेल', 'डूइंग', 'गोइंग', 'आवर', 'योर', 'एनी', 'सम',
]);

/** Hindi words in Latin letters (Hinglish). */
const HINDI_LATIN = new Set([
  'kya', 'hai', 'hain', 'kaise', 'kaisa', 'kaisi', 'kitna', 'kitne', 'kitni', 'mera', 'meri', 'mere', 'mujhe',
  'ka', 'ki', 'ke', 'ko', 'mein', 'se', 'aur', 'yeh', 'ye', 'aaj', 'batao', 'bataiye', 'dikhao', 'kholo',
  'karo', 'kijiye', 'chahiye', 'nahi', 'nahin', 'haan', 'abhi', 'kyun', 'kyon', 'kab', 'kaun', 'tha', 'thi',
  'hua', 'gaya', 'raha', 'agar', 'toh', 'bhi', 'sab', 'bahut', 'kuch', 'samjhao', 'kharido', 'becho', 'aap',
  'hum', 'apna', 'wala', 'liye', 'jodo', 'lagao', 'upar', 'neeche', 'paisa', 'paise', 'rupaye', 'hoga', 'hoon',
]);

/** Common English words in Latin letters. */
const ENGLISH_LATIN = new Set([
  'what', 'is', 'the', 'my', 'how', 'much', 'many', 'show', 'open', 'tell', 'me', 'about', 'this', 'that',
  'explain', 'please', 'can', 'you', 'do', 'does', 'are', 'where', 'when', 'why', 'who', 'which', 'give',
  'search', 'find', 'go', 'to', 'of', 'in', 'on', 'and', 'with', 'for', 'it', 'i', 'we', 'buy', 'sell', 'add',
  'today', 'value', 'price', 'stock', 'stocks', 'market', 'news', 'page', 'risk', 'have', 'has', 'did', 'was',
  'should', 'would', 'could', 'will', 'now', 'latest', 'up', 'down', 'last', 'next', 'a', 'an', 'portfolio',
  'watchlist', 'alert', 'set', 'doing', 'going', 'your', 'any', 'some', 'shares', 'above', 'below',
]);

const DEVANAGARI = /[\u0900-\u097F]/;

/** "en" or "hi" from the words of a question; null when it can't tell. */
export function detectLanguage(text: string): 'en' | 'hi' | null {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\s']/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  let en = 0;
  let hi = 0;

  for (const word of words) {
    if (DEVANAGARI.test(word)) {
      if (HINDI_DEVANAGARI.has(word)) hi += 2;
      else if (ENGLISH_DEVANAGARI.has(word)) en += 1;
      // Names and loan words ("पोर्टफोलियो") lean only slightly towards Hindi.
      else hi += 0.5;
    } else if (HINDI_LATIN.has(word)) {
      hi += 2;
    } else if (ENGLISH_LATIN.has(word)) {
      en += 1;
    } else {
      en += 0.5;
    }
  }

  if (en === hi) return null;

  return en > hi ? 'en' : 'hi';
}

const ASK_ENGLISH =
  /\b(?:in|into)\s+english\b|\benglish\s+(?:mein|me|main)\b|अंग्रेज़?ी\s+में|इंग्लिश\s+में|इन\s+इंग्लिश/giu;
const ASK_HINDI =
  /\b(?:in|into)\s+hindi\b|\bhindi\s+(?:mein|me|main)\b|(?:हिंदी|हिन्दी)\s+में|इन\s+हिंदी/giu;

/** "answer in English" / "अंग्रेज़ी में बताओ": the reply language asked for (the last one said wins). */
export function requestedLanguage(text: string): 'en' | 'hi' | null {
  const last = (pattern: RegExp) => {
    let index = -1;

    for (const match of text.matchAll(pattern)) index = match.index ?? index;

    return index;
  };
  const english = last(ASK_ENGLISH);
  const hindi = last(ASK_HINDI);

  if (english === -1 && hindi === -1) return null;

  return english > hindi ? 'en' : 'hi';
}

/**
 * The language of this one answer: an explicit "answer in …" wins; then a
 * fixed setting (English/Hindi); in Auto, the language of the question
 * (English when it can't tell).
 */
export function resolveReplyLanguage(
  setting: AiReplyLanguage | undefined,
  question: string,
): ConcreteReplyLanguage {
  const asked = requestedLanguage(question);
  const english =
    setting === AiReplyLanguage.EN_US ? AiReplyLanguage.EN_US : AiReplyLanguage.EN_IN;

  if (asked) return asked === 'hi' ? AiReplyLanguage.HI_IN : english;
  // No setting = English (older clients); only "auto" detects.
  if (setting !== AiReplyLanguage.AUTO) return setting ?? AiReplyLanguage.EN_IN;

  return detectLanguage(question) === 'hi'
    ? AiReplyLanguage.HI_IN
    : AiReplyLanguage.EN_IN;
}
