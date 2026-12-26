import {
  analyzeRisk,
  concentrationLevel,
  RiskSymbolInfo,
} from './risk-calculator';
import { ConcentrationLevel } from './risk.constants';
import { toDecimal } from '../portfolio/portfolio-decimal';

const info = (entries: Record<string, RiskSymbolInfo>) =>
  new Map(Object.entries(entries));

describe('analyzeRisk', () => {
  it('returns empty figures for an empty portfolio', () => {
    const result = analyzeRisk([], new Map());

    expect(result.holdingsCount).toBe(0);
    expect(result.largestHolding).toBeNull();
    expect(result.concentration).toBeNull();
    expect(result.industries).toEqual([]);
    expect(result.beta).toBeNull();
    expect(result.marketDrop).toBeNull();
  });

  it('computes weights, HHI, industries, beta and the 10% fall exactly', () => {
    const result = analyzeRisk(
      [
        { symbol: 'AAPL', marketValue: '6000' },
        { symbol: 'MSFT', marketValue: '3000' },
        { symbol: 'XOM', marketValue: '1000' },
      ],
      info({
        AAPL: { industry: 'Technology', beta: 1.2 },
        MSFT: { industry: 'Technology', beta: 0.9 },
        XOM: { industry: 'Energy', beta: 0.8 },
      }),
    );

    expect(result.pricedValue.toFixed()).toBe('10000');
    expect(result.largestHolding).toMatchObject({ symbol: 'AAPL' });
    expect(result.largestHolding?.percent.toFixed()).toBe('60');
    // AAPL alone falls 10 % → a 60 % holding moves the portfolio −6 %.
    expect(result.largestHolding?.dropPercent.toFixed()).toBe('-10');
    expect(result.largestHolding?.portfolioChangePercent.toFixed()).toBe('-6');
    // 60² + 30² + 10² = 4600
    expect(result.concentration?.hhi.toFixed()).toBe('4600');
    expect(result.concentration?.level).toBe(ConcentrationLevel.HIGH);
    expect(
      result.industries.map((i) => [i.industry, i.percent.toFixed()]),
    ).toEqual([
      ['Technology', '90'],
      ['Energy', '10'],
    ]);
    expect(result.industries[0].symbols).toEqual(['AAPL', 'MSFT']);
    // (6000×1.2 + 3000×0.9 + 1000×0.8) / 10000 = 1.07
    expect(result.beta?.value.toFixed()).toBe('1.07');
    expect(result.beta?.coveragePercent.toFixed()).toBe('100');
    expect(result.marketDrop?.estimatedChangePercent.toFixed()).toBe('-10.7');
    expect(result.marketDrop?.estimatedChangeValue.toFixed()).toBe('-1070');
  });

  it('excludes holdings without a price, beta or industry and names them', () => {
    const result = analyzeRisk(
      [
        { symbol: 'AAPL', marketValue: '7500' },
        { symbol: 'SPY', marketValue: '2500' },
        { symbol: 'NOPRICE', marketValue: null },
      ],
      info({
        AAPL: { industry: 'Technology', beta: 2 },
        SPY: { industry: null, beta: null },
      }),
    );

    expect(result.pricedCount).toBe(2);
    expect(result.unpricedSymbols).toEqual(['NOPRICE']);
    expect(result.missingBetaSymbols).toEqual(['SPY']);
    expect(result.missingIndustrySymbols).toEqual(['SPY']);
    expect(result.industries.map((i) => i.industry)).toEqual([
      'Technology',
      'Unclassified',
    ]);
    expect(result.beta?.value.toFixed()).toBe('2');
    expect(result.beta?.coveragePercent.toFixed()).toBe('75');
    expect(result.marketDrop?.estimatedChangeValue.toFixed()).toBe('-1500');
  });

  it('has no beta when no holding has one', () => {
    const result = analyzeRisk(
      [{ symbol: 'X', marketValue: '100' }],
      info({ X: { industry: 'Tech', beta: null } }),
    );

    expect(result.concentration?.hhi.toFixed()).toBe('10000');
    expect(result.concentration?.effectiveHoldings.toFixed()).toBe('1');
    expect(result.beta).toBeNull();
    expect(result.marketDrop).toBeNull();
  });

  it('labels concentration bands', () => {
    expect(concentrationLevel(toDecimal(1499))).toBe(ConcentrationLevel.LOW);
    expect(concentrationLevel(toDecimal(1500))).toBe(ConcentrationLevel.MEDIUM);
    expect(concentrationLevel(toDecimal(2500))).toBe(ConcentrationLevel.MEDIUM);
    expect(concentrationLevel(toDecimal(2501))).toBe(ConcentrationLevel.HIGH);
  });
});
