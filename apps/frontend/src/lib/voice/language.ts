import type { VoiceLanguage, VoiceMode } from "@/store/voice.store";

/**
 * Which language a spoken request is in, for the short replies the browser
 * says itself ("Opening Portfolio."). Same rules as the server
 * (backend ai-language.ts), which decides the language of AI answers: the
 * words decide, not the script. English heard by a hi-IN recogniser comes in
 * Devanagari ("ओपन पोर्टफोलियो") and still counts as English; Hindi typed in
 * English letters ("mera portfolio kholo") counts as Hindi.
 */

const HINDI_DEVANAGARI = new Set(
  "है हैं क्या कैसे कैसा कैसी कितना कितने कितनी मेरा मेरी मेरे मुझे का की के को में से पर और यह ये वह वो आज कल बताओ बताइए बताएं दिखाओ खोलो करो करें कीजिए चाहिए नहीं हां अभी क्यों कब कौन था थी हुआ गया रहा रही अगर तो भी सब बहुत कुछ समझाओ आप मैं हम अपना अपने लिए जोड़ो लगाओ खरीदे बेचे ऊपर नीचे सकता सकते होगा हूं हो".split(" "),
);
const ENGLISH_DEVANAGARI = new Set(
  "व्हाट वॉट इज इज़ द माय हाउ मच मेनी शो ओपन टेल मी अबाउट दिस देट दैट एक्सप्लेन प्लीज़ प्लीज कैन यू डू डज आर वेयर व्हेन व्हाई हू विच गिव सर्च फाइंड गो टू ऑफ इन ऑन एंड विद फॉर इट आई वी बाय सेल ऐड टुडे वैल्यू प्राइस स्टॉक स्टॉक्स हैव हैज नाउ लेटेस्ट अप डाउन ओके हेलो सेट शेयर्स अबव बिलो योर".split(" "),
);
const HINDI_LATIN = new Set(
  "kya hai hain kaise kaisa kaisi kitna kitne kitni mera meri mere mujhe ka ki ke ko mein se aur yeh ye aaj batao bataiye dikhao kholo karo kijiye chahiye nahi nahin haan abhi kyun kyon kab kaun tha thi hua gaya raha agar toh bhi sab bahut kuch samjhao kharido becho aap hum apna wala liye jodo lagao upar neeche paisa paise hoga hoon".split(" "),
);
const ENGLISH_LATIN = new Set(
  "what is the my how much many show open tell me about this that explain please can you do does are where when why who which give search find go to of in on and with for it i we buy sell add today value price stock stocks market news page risk have has did was should would could will now latest up down a an portfolio watchlist alert set your any some shares above below".split(" "),
);
const DEVANAGARI = /[\u0900-\u097F]/;

export function detectLanguage(text: string): "en" | "hi" | null {
  let en = 0;
  let hi = 0;

  for (const word of text.toLowerCase().replace(/[^\p{L}\p{M}\s']/gu, " ").split(/\s+/).filter(Boolean)) {
    if (DEVANAGARI.test(word)) {
      if (HINDI_DEVANAGARI.has(word)) hi += 2;
      else if (ENGLISH_DEVANAGARI.has(word)) en += 1;
      else hi += 0.5;
    } else if (HINDI_LATIN.has(word)) hi += 2;
    else if (ENGLISH_LATIN.has(word)) en += 1;
    else en += 0.5;
  }

  return en === hi ? null : en > hi ? "en" : "hi";
}

const ASK_ENGLISH = /\b(?:in|into)\s+english\b|\benglish\s+(?:mein|me|main)\b|अंग्रेज़?ी\s+में|इंग्लिश\s+में|इन\s+इंग्लिश/iu;
const ASK_HINDI = /\b(?:in|into)\s+hindi\b|\bhindi\s+(?:mein|me|main)\b|(?:हिंदी|हिन्दी)\s+में|इन\s+हिंदी/iu;

/** The language one reply should be in: "answer in English" wins; then a fixed setting; in Auto the question's words. */
export function replyLanguageFor(question: string, mode: VoiceMode, fallback: VoiceLanguage): VoiceLanguage {
  const english: VoiceLanguage = mode === "en-US" ? "en-US" : "en-IN";

  if (ASK_HINDI.test(question) && !ASK_ENGLISH.test(question)) return "hi-IN";
  if (ASK_ENGLISH.test(question)) return english;
  if (mode !== "auto") return mode;

  const detected = detectLanguage(question);

  return detected === "hi" ? "hi-IN" : detected === "en" ? "en-IN" : fallback;
}

/** Text that is mostly Devanagari is read with a Hindi voice (e.g. a Copilot answer written in Hindi). */
export function textLanguage(text: string, fallback: VoiceLanguage): VoiceLanguage {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return fallback;

  const devanagari = letters.filter((ch) => DEVANAGARI.test(ch)).length;

  if (devanagari / letters.length > 0.4) return "hi-IN";

  return fallback === "hi-IN" ? "en-IN" : fallback;
}
