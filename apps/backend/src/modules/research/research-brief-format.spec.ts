import {
  briefFacts,
  compactMoney,
  compactMoneyFromMillions,
  percentText,
} from './research-brief-format';

describe('research brief formatting', () => {
  it('writes money in compact form', () => {
    expect(compactMoneyFromMillions(5_020_000)).toBe('$5.02T');
    expect(compactMoney(159_590_000_000)).toBe('$159.59B');
    expect(compactMoney(null)).toBeNull();
  });

  it('writes percentages with one decimal', () => {
    expect(percentText(28.437)).toBe('28.4%');
    expect(percentText(undefined)).toBeNull();
  });

  it('gives the model readable figures and no URLs', () => {
    const facts = briefFacts({
      symbol: 'AAPL',
      profile: {
        name: 'Apple Inc.',
        exchange: 'NASDAQ',
        country: 'US',
        currency: 'USD',
        industry: 'Technology',
        ipo: '1980-12-12',
        marketCapitalization: 5_020_000,
        shareOutstanding: 14_000,
        logo: 'https://logo',
        website: 'https://apple.com',
      },
      metrics: null,
      recommendations: [],
      peers: [],
      nextEarnings: {
        date: '2027-01-28',
        hour: 'amc',
        quarter: 1,
        year: 2027,
        epsEstimate: 2.5,
        revenueEstimate: 159_590_000_000,
      },
      unavailable: ['metrics'],
      stale: false,
      fetchedAt: null,
    } as never);

    expect(facts.profile?.marketCap).toBe('$5.02T');
    expect(facts.nextEarnings).toMatchObject({
      timing: 'after market close',
      revenueEstimate: '$159.59B',
      epsEstimate: '$2.50',
    });
    expect(JSON.stringify(facts)).not.toContain('https://');
  });
});
