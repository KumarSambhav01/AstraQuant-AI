import { AiReplyLanguage } from './ai.constants';
import { detectLanguage, requestedLanguage, resolveReplyLanguage } from './ai-language';

describe('ai-language', () => {
  it.each([
    ['What is my portfolio worth?', 'en'],
    ['व्हाट इज माय पोर्टफोलियो वैल्यू', 'en'],
    ['शो मी द न्यूज़', 'en'],
    ['मेरा पोर्टफोलियो कैसा है', 'hi'],
    ['mera portfolio kaisa hai', 'hi'],
    ['apple ka price kya hai', 'hi'],
    ['open portfolio', 'en'],
  ])('detects %p as %p', (text, language) => {
    expect(detectLanguage(text)).toBe(language);
  });

  it('cannot tell an empty question', () => {
    expect(detectLanguage('')).toBeNull();
  });

  it.each([
    ['answer in English please', 'en'],
    ['अंग्रेज़ी में बताओ', 'en'],
    ['english mein batao', 'en'],
    ['tell me in Hindi', 'hi'],
    ['हिंदी में बताओ', 'hi'],
    ['how is AAPL doing', null],
  ])('reads the requested language in %p', (text, language) => {
    expect(requestedLanguage(text)).toBe(language);
  });

  it('a fixed setting wins over detection, a request wins over both', () => {
    expect(resolveReplyLanguage(AiReplyLanguage.HI_IN, 'What is my portfolio worth?')).toBe('hi-IN');
    expect(resolveReplyLanguage(AiReplyLanguage.EN_US, 'mera portfolio kaisa hai')).toBe('en-US');
    expect(resolveReplyLanguage(AiReplyLanguage.EN_US, 'answer in Hindi')).toBe('hi-IN');
    expect(resolveReplyLanguage(AiReplyLanguage.HI_IN, 'answer in English')).toBe('en-IN');
    expect(resolveReplyLanguage(undefined, 'mera portfolio kaisa hai')).toBe('en-IN');
    expect(resolveReplyLanguage(AiReplyLanguage.AUTO, 'mera portfolio kaisa hai')).toBe('hi-IN');
    expect(resolveReplyLanguage(AiReplyLanguage.AUTO, '')).toBe('en-IN');
  });
});
