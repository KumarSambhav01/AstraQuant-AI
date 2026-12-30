/** Plain-words explanations behind the small "?" tips. */
export const GLOSSARY = {
  unrealisedPnl:
    "Profit or loss on shares you still own: what they're worth now minus what you paid. It only becomes real when you sell.",
  realisedPnl: "Profit or loss you have locked in by selling shares, compared with what you paid for them.",
  averageCost:
    "What you paid per share on average across your buys, including fees. Selling doesn't change it.",
  allocation: "How much of your portfolio's current value sits in each holding, as a percentage.",
  beta: "How much a stock tends to move when the whole market moves. 1 moves with the market; 1.5 moves about 50% more; 0.5 about half as much.",
  hhi: "A concentration score from 0 to 10,000. Higher means your money is packed into fewer holdings, so one bad stock hurts more.",
  pe: "Price-to-earnings: the share price divided by yearly profit per share. It shows how many years of current profit the price pays for.",
  etf: "Exchange-traded fund: one share that holds a basket of stocks, such as the 500 in the S&P 500, traded like a single stock.",
  currency:
    "Every amount is converted to the currency you choose at today's rate. Gains from currency moves are left out; stocks keep their own currency in forms.",
  indianStocks:
    "NSE stocks end in .NS and BSE stocks in .BO (for example RELIANCE.NS). They are priced in rupees. Their research page shows the sector, returns and price range; financials and company news cover US stocks only for now.",
  indices: "NIFTY 50 and SENSEX track India's largest companies. They are levels in points, not money, so they are never converted.",
  priceAlert:
    "Pick above or below and a target price. Prices are checked about every 5 minutes while the app runs; you get one notification (the bell) when it's reached.",
  aiBrief:
    "A short AI summary of this report and recent news that explains the key numbers in plain words. It never says buy, sell or hold.",
  voiceLanguage:
    "Auto answers in the language you speak, English or Hindi, even when you mix them. Say “answer in English” or “हिंदी में बताओ” to switch for one answer.",
  handsFree:
    "When on, the microphone stays on and listens only for your assistant's name. Nothing else is kept. It pauses while speaking, when the tab is hidden and after 10 idle minutes.",
  voiceForms:
    "Say “I bought 10 Apple at 180”, “alert me when Tesla goes above 250” or “add Apple to my watchlist”. The assistant fills the form and asks for anything missing. You always tap Save yourself.",
} as const;

/** The same explanations in simple Hindi (shown under the English when the voice language is Hindi). */
export const GLOSSARY_HI: Record<keyof typeof GLOSSARY, string> = {
  unrealisedPnl: "जो शेयर अभी आपके पास हैं उन पर फायदा या नुकसान: आज की कीमत में से आपकी दी हुई कीमत घटाकर। बेचने पर ही यह पक्का होता है।",
  realisedPnl: "शेयर बेचकर पक्का किया गया फायदा या नुकसान, आपकी दी हुई कीमत के मुकाबले।",
  averageCost: "आपने हर शेयर के लिए औसतन कितना दिया, फीस समेत। बेचने से यह नहीं बदलता।",
  allocation: "आपके पोर्टफोलियो की आज की कीमत का कितना हिस्सा हर शेयर में है, प्रतिशत में।",
  beta: "पूरा बाज़ार हिलने पर शेयर कितना हिलता है। 1 = बाज़ार जितना; 1.5 = लगभग 50% ज़्यादा; 0.5 = लगभग आधा।",
  hhi: "0 से 10,000 तक का स्कोर। ज़्यादा = पैसा कम शेयरों में, तो एक शेयर गिरने से ज़्यादा नुकसान।",
  pe: "शेयर की कीमत भाग सालाना मुनाफ़ा प्रति शेयर। कीमत कितने साल के मुनाफ़े के बराबर है।",
  etf: "एक शेयर जिसमें कई शेयरों की टोकरी होती है (जैसे S&P 500 के 500), और जो एक शेयर की तरह बिकता है।",
  currency: "हर रकम आपकी चुनी करेंसी में आज के रेट से बदलकर दिखती है। करेंसी बदलने का फायदा-नुकसान नहीं जुड़ता।",
  indianStocks: "NSE शेयर .NS पर और BSE शेयर .BO पर ख़त्म होते हैं (जैसे RELIANCE.NS)। इनकी कीमत रुपये में है। रिसर्च पेज सेक्टर, रिटर्न और कीमत की रेंज दिखाता है; कंपनी के वित्तीय आंकड़े और न्यूज़ अभी सिर्फ़ अमेरिकी शेयरों के लिए हैं।",
  indices: "NIFTY 50 और SENSEX भारत की सबसे बड़ी कंपनियों को दिखाते हैं। ये पॉइंट हैं, पैसा नहीं, इसलिए बदले नहीं जाते।",
  priceAlert: "ऊपर या नीचे और एक कीमत चुनें। ऐप चलते समय लगभग हर 5 मिनट में कीमत देखी जाती है; कीमत पहुंचने पर एक सूचना (घंटी) मिलती है।",
  aiBrief: "इस रिपोर्ट और ताज़ा ख़बरों का छोटा AI सार, जो मुख्य आंकड़े आसान शब्दों में समझाता है। यह कभी ख़रीदने, बेचने या रखने की सलाह नहीं देता।",
  voiceLanguage: "ऑटो उसी भाषा में जवाब देता है जिसमें आप बोलें, अंग्रेज़ी या हिंदी, मिलाकर भी। एक जवाब के लिए “answer in English” या “हिंदी में बताओ” बोलें।",
  handsFree: "चालू होने पर माइक चालू रहता है और सिर्फ़ असिस्टेंट का नाम सुनता है। बाकी कुछ नहीं रखा जाता। बोलते समय, टैब छिपने पर और 10 मिनट कुछ न करने पर रुक जाता है।",
  voiceForms: "बोलें “मैंने Apple के 10 शेयर 180 पर खरीदे”, “Tesla 250 के ऊपर जाए तो अलर्ट लगाओ” या “Apple को वॉचलिस्ट में जोड़ो”। असिस्टेंट फॉर्म भरता है और जो कमी हो वह पूछता है। Save हमेशा आप ख़ुद दबाएं।",
};
