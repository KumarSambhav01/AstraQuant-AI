import { create } from "zustand";

import type { ExplainPage } from "@/types/ai";
import type { VoiceLanguage } from "@/store/voice.store";

/** Where the user is: the page the voice assistant explains or uses as context. */
export interface PageContext {
  page: ExplainPage;
  /** Stock and research pages. */
  symbol?: string;
}

interface PageTabState {
  /** The open tab of a page whose tabs are not in the URL (Portfolio: "risk"). */
  tab: string | null;
  setTab: (tab: string | null) => void;
}

/** Pages report their open in-page tab here (cleared when they unmount). */
export const usePageTabStore = create<PageTabState>()((set) => ({
  tab: null,
  setTab: (tab) => set({ tab }),
}));

function symbolFrom(segment: string | undefined): string | undefined {
  if (!segment) return undefined;

  try {
    const symbol = decodeURIComponent(segment).trim().toUpperCase();

    return /^\^?[A-Z0-9.&-]{1,20}$/.test(symbol) ? symbol : undefined;
  } catch {
    return undefined;
  }
}

/** Maps the current URL (and in-page tab) to a page the backend can explain. `null` = unknown page. */
export function pageContextFor(pathname: string, search: string, tab: string | null): PageContext | null {
  const [first, second] = pathname.split("/").filter(Boolean);
  const params = new URLSearchParams(search);

  switch (first) {
    case undefined:
      return { page: "overview" };
    case "portfolio":
      return { page: tab === "risk" ? "risk" : "portfolio" };
    case "markets":
      return { page: "markets" };
    case "watchlist":
      return { page: "watchlist" };
    case "news":
      return { page: "news" };
    case "documents":
      return { page: "documents" };
    case "copilot":
      return { page: "copilot" };
    case "settings":
      return { page: "settings" };
    case "notifications":
      return { page: params.get("tab") === "alerts" ? "alerts" : "notifications" };
    case "stocks": {
      const symbol = symbolFrom(second);

      return symbol ? { page: "stock", symbol } : null;
    }
    case "research": {
      const symbol = symbolFrom(second);

      // The research search page has no data of its own: describe it like Markets' search.
      return symbol ? { page: "research", symbol } : { page: "markets" };
    }
    default:
      return null;
  }
}

type Bilingual = { en: string; hi: string };

/**
 * Fixed, short page summaries read in voice help mode when a page opens
 * (no AI call). Plain sentences for listening.
 */
export const PAGE_SUMMARIES: Record<ExplainPage, Bilingual> = {
  overview: {
    en: "Overview. Your portfolio value, today's market, your watchlist and the latest news.",
    hi: "ओवरव्यू। आपके पोर्टफोलियो की कीमत, आज का बाज़ार, आपकी वॉचलिस्ट और ताज़ा खबरें।",
  },
  portfolio: {
    en: "Portfolio. Your holdings, profit and loss, and your trades. Tap Add transaction to record a buy or sell.",
    hi: "पोर्टफोलियो। आपके शेयर, फायदा और नुकसान, और आपके सौदे। खरीद या बिक्री लिखने के लिए Add transaction दबाएं।",
  },
  risk: {
    en: "Portfolio risk. How concentrated your portfolio is and how much it may move with the market.",
    hi: "पोर्टफोलियो जोखिम। आपका पैसा कितने शेयरों में बंटा है और बाज़ार गिरने पर कितना असर हो सकता है।",
  },
  markets: {
    en: "Markets. Whether the market is open, the main index funds, top movers and coming earnings.",
    hi: "मार्केट्स। बाज़ार खुला है या नहीं, मुख्य इंडेक्स, सबसे ज़्यादा चढ़े और गिरे शेयर, और आने वाले नतीजे।",
  },
  stock: {
    en: "Stock page. The price, today's change and a chart. You can add it to your watchlist or set a price alert.",
    hi: "शेयर का पेज। कीमत, आज का बदलाव और चार्ट। आप इसे वॉचलिस्ट में जोड़ सकते हैं या प्राइस अलर्ट लगा सकते हैं।",
  },
  research: {
    en: "Research report. The company profile, key numbers, analyst ratings and similar companies.",
    hi: "रिसर्च रिपोर्ट। कंपनी की जानकारी, मुख्य आंकड़े, विश्लेषकों की राय और मिलती-जुलती कंपनियां।",
  },
  watchlist: {
    en: "Watchlist. Stocks you follow with their live prices. Type a symbol and tap Add to watchlist.",
    hi: "वॉचलिस्ट। जिन शेयरों पर आप नज़र रखते हैं, उनकी ताज़ा कीमतें। सिंबल लिखकर Add to watchlist दबाएं।",
  },
  news: {
    en: "News. Stories about your stocks, and general, forex, crypto and merger news.",
    hi: "न्यूज़। आपके शेयरों की खबरें, और आम, फॉरेक्स, क्रिप्टो और मर्जर की खबरें।",
  },
  documents: {
    en: "Documents. Upload a PDF report, then ask the Copilot about it.",
    hi: "डॉक्यूमेंट्स। PDF रिपोर्ट अपलोड करें, फिर कोपायलट से उसके बारे में पूछें।",
  },
  copilot: {
    en: "AI Copilot. Ask questions about stocks, your portfolio or your documents, by typing or speaking.",
    hi: "AI कोपायलट। शेयरों, अपने पोर्टफोलियो या डॉक्यूमेंट्स के बारे में लिखकर या बोलकर पूछें।",
  },
  notifications: {
    en: "Notifications. Messages from your price alerts. You can mark them read.",
    hi: "नोटिफिकेशन। आपके प्राइस अलर्ट के संदेश। आप उन्हें पढ़ा हुआ मार्क कर सकते हैं।",
  },
  alerts: {
    en: "Price alerts. Pick a stock, above or below, and a target price, then tap Create alert.",
    hi: "प्राइस अलर्ट। शेयर चुनें, ऊपर या नीचे, और लक्ष्य कीमत, फिर Create alert दबाएं।",
  },
  settings: {
    en: "Settings. Your name, password, theme, currency, voice and the assistant's name.",
    hi: "सेटिंग्स। आपका नाम, पासवर्ड, थीम, करेंसी, आवाज़ और असिस्टेंट का नाम।",
  },
};

/** Picks the Hindi or English text for the voice language. */
export const inLanguage = (text: Bilingual, language: VoiceLanguage): string =>
  language === "hi-IN" ? text.hi : text.en;
