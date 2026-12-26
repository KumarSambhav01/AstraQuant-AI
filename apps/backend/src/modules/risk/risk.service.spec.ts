jest.mock('../portfolio/portfolio.service', () => ({
  PortfolioService: class {},
}));
jest.mock('../research/research.service', () => ({
  ResearchService: class {},
}));

import { RiskService } from './risk.service';

interface HoldingStub {
  symbol: string;
  marketValueUsd: string | null;
  currency?: string;
}

function setup(holdings: HoldingStub[], currencyNote: string | null = null) {
  const portfolioService = {
    getHoldings: jest.fn().mockResolvedValue({
      currency: 'USD',
      holdings,
      pricesComplete: holdings.every((h) => h.marketValueUsd !== null),
      unpricedSymbols: [],
      unconvertedSymbols: [],
      currencyNote,
      asOf: '2026-12-26T10:00:00.000Z',
    }),
  };
  const researchService = {
    getProfile: jest.fn((symbol: string) =>
      symbol === 'FAIL'
        ? Promise.reject(new Error('provider down'))
        : Promise.resolve({
            data: { industry: 'Technology' },
            stale: symbol === 'OLD',
            fetchedAt: '',
          }),
    ),
    getMetrics: jest.fn((symbol: string) =>
      symbol === 'FAIL'
        ? Promise.reject(new Error('provider down'))
        : Promise.resolve({ data: { beta: 1.5 }, stale: false, fetchedAt: '' }),
    ),
  };

  return {
    portfolioService,
    researchService,
    service: new RiskService(
      portfolioService as never,
      researchService as never,
    ),
  };
}

describe('RiskService', () => {
  it('scopes to the user and formats decimal strings', async () => {
    const ctx = setup([
      { symbol: 'AAPL', marketValueUsd: '3000.00' },
      { symbol: 'OLD', marketValueUsd: '1000.00' },
    ]);

    const risk = await ctx.service.getRisk('user-1');

    expect(ctx.portfolioService.getHoldings).toHaveBeenCalledWith('user-1');
    expect(risk).toMatchObject({
      currency: 'USD',
      pricedValue: '4000.00',
      largestHolding: {
        symbol: 'AAPL',
        marketValue: '3000.00',
        percent: '75.00',
        dropPercent: '-10.00',
        portfolioChangePercent: '-7.50',
      },
      concentration: { hhi: 6250, level: 'high', effectiveHoldings: '1.6' },
      beta: { value: '1.50', coveragePercent: '100.00' },
      marketDrop: {
        marketChangePercent: '-10.00',
        estimatedChangePercent: '-15.00',
        estimatedChangeValue: '-600.00',
      },
      stale: true,
    });
  });

  it('does not look up unpriced holdings and survives failed lookups', async () => {
    const ctx = setup([
      { symbol: 'FAIL', marketValueUsd: '500' },
      { symbol: 'GONE', marketValueUsd: null },
    ]);

    const risk = await ctx.service.getRisk('user-1');

    expect(ctx.researchService.getProfile).not.toHaveBeenCalledWith('GONE');
    expect(risk.beta).toBeNull();
    expect(risk.marketDrop).toBeNull();
    expect(risk.coverage).toEqual({
      holdingsCount: 2,
      pricedCount: 1,
      unpricedSymbols: ['GONE'],
      missingBetaSymbols: ['FAIL'],
      missingIndustrySymbols: ['FAIL'],
    });
  });

  it('weights a mixed USD + INR portfolio by USD value and skips research for Indian stocks', async () => {
    // AAPL $3,000; RELIANCE.NS ₹80,000 already converted to $1,000.
    const ctx = setup(
      [
        { symbol: 'AAPL', marketValueUsd: '3000.00', currency: 'USD' },
        { symbol: 'RELIANCE.NS', marketValueUsd: '1000.00', currency: 'INR' },
      ],
      'converted at the current rate; currency gains are not included',
    );

    const risk = await ctx.service.getRisk('user-1');

    expect(risk).toMatchObject({
      currency: 'USD',
      pricedValue: '4000.00',
      largestHolding: { symbol: 'AAPL', percent: '75.00' },
      currencyNote: expect.stringMatching(/currency gains/),
      coverage: {
        pricedCount: 2,
        missingBetaSymbols: ['RELIANCE.NS'],
        missingIndustrySymbols: ['RELIANCE.NS'],
      },
    });
    expect(ctx.researchService.getProfile).not.toHaveBeenCalledWith(
      'RELIANCE.NS',
    );
  });

  it('handles an empty portfolio', async () => {
    const risk = await setup([]).service.getRisk('user-1');

    expect(risk).toMatchObject({
      pricedValue: '0.00',
      largestHolding: null,
      concentration: null,
      industries: [],
      beta: null,
      marketDrop: null,
    });
  });
});
