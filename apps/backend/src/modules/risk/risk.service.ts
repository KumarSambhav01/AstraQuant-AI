import { Injectable, Logger } from '@nestjs/common';
import type { Decimal } from 'decimal.js';

import { PORTFOLIO_CURRENCY } from '../portfolio/portfolio.constants';
import { isIndianSymbol } from '../market-data/market-symbols';
import { formatDecimal } from '../portfolio/portfolio-decimal';
import { PortfolioService } from '../portfolio/portfolio.service';
import { ResearchService } from '../research/research.service';

import { PortfolioRiskResponse } from './dto/risk-response.dto';
import { analyzeRisk, RiskSymbolInfo } from './risk-calculator';
import { RISK_OUTPUT_DECIMALS } from './risk.constants';

const fixed = (value: Decimal, decimals: number) =>
  formatDecimal(value, decimals);
const money = (value: Decimal) => fixed(value, RISK_OUTPUT_DECIMALS.MONEY);
const pct = (value: Decimal) => fixed(value, RISK_OUTPUT_DECIMALS.PERCENT);

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Portfolio risk from current holdings (live quotes) plus each company's
 * industry and beta (shared research cache). Read-only, per user.
 */
@Injectable()
export class RiskService {
  private readonly logger = new Logger(RiskService.name);

  constructor(
    private readonly portfolioService: PortfolioService,
    private readonly researchService: ResearchService,
  ) {}

  async getRisk(userId: string): Promise<PortfolioRiskResponse> {
    const { holdings, asOf, currencyNote, unconvertedSymbols } =
      await this.portfolioService.getHoldings(userId);
    const pricedSymbols = holdings
      .filter((h) => h.marketValueUsd !== null)
      .map((h) => h.symbol);
    const { info, stale } = await this.loadSymbolInfo(pricedSymbols);

    // Every weight uses the USD value, so INR and USD holdings compare fairly.
    const analysis = analyzeRisk(
      holdings.map((h) => ({ symbol: h.symbol, marketValue: h.marketValueUsd })),
      info,
    );

    return {
      currency: PORTFOLIO_CURRENCY,
      currencyNote,
      unconvertedSymbols,
      pricedValue: money(analysis.pricedValue),
      largestHolding: analysis.largestHolding && {
        symbol: analysis.largestHolding.symbol,
        marketValue: money(analysis.largestHolding.value),
        percent: pct(analysis.largestHolding.percent),
        dropPercent: pct(analysis.largestHolding.dropPercent),
        portfolioChangePercent: pct(
          analysis.largestHolding.portfolioChangePercent,
        ),
      },
      concentration: analysis.concentration && {
        hhi: Number(
          fixed(analysis.concentration.hhi, RISK_OUTPUT_DECIMALS.HHI),
        ),
        level: analysis.concentration.level,
        effectiveHoldings: fixed(
          analysis.concentration.effectiveHoldings,
          RISK_OUTPUT_DECIMALS.EFFECTIVE_HOLDINGS,
        ),
      },
      industries: analysis.industries.map((row) => ({
        industry: row.industry,
        marketValue: money(row.value),
        percent: pct(row.percent),
        symbols: row.symbols,
      })),
      beta: analysis.beta && {
        value: fixed(analysis.beta.value, RISK_OUTPUT_DECIMALS.BETA),
        coveredValue: money(analysis.beta.coveredValue),
        coveragePercent: pct(analysis.beta.coveragePercent),
      },
      marketDrop: analysis.marketDrop && {
        marketChangePercent: pct(analysis.marketDrop.marketChangePercent),
        estimatedChangePercent: pct(analysis.marketDrop.estimatedChangePercent),
        estimatedChangeValue: money(analysis.marketDrop.estimatedChangeValue),
        coveredValue: money(analysis.marketDrop.coveredValue),
        coveragePercent: pct(analysis.marketDrop.coveragePercent),
      },
      coverage: {
        holdingsCount: analysis.holdingsCount,
        pricedCount: analysis.pricedCount,
        unpricedSymbols: analysis.unpricedSymbols,
        missingBetaSymbols: analysis.missingBetaSymbols,
        missingIndustrySymbols: analysis.missingIndustrySymbols,
      },
      stale,
      asOf,
    };
  }

  /** Industry and beta per symbol; a failed lookup leaves that field null. */
  private async loadSymbolInfo(symbols: readonly string[]) {
    let stale = false;
    const entries = await Promise.all(
      [...new Set(symbols)].map(
        async (symbol): Promise<[string, RiskSymbolInfo]> => {
          // No industry or beta source for NSE/BSE yet.
          if (isIndianSymbol(symbol)) {
            return [symbol, { industry: null, beta: null }];
          }

          const [profile, metrics] = await Promise.allSettled([
            this.researchService.getProfile(symbol),
            this.researchService.getMetrics(symbol),
          ]);

          for (const [part, result] of [
            ['profile', profile],
            ['metrics', metrics],
          ] as const) {
            if (result.status === 'rejected') {
              this.logger.warn(
                `Risk: ${part} unavailable for ${symbol}: ${errorMessage(result.reason)}`,
              );
            } else if (result.value.stale) {
              stale = true;
            }
          }

          const beta =
            metrics.status === 'fulfilled'
              ? (metrics.value.data?.beta ?? null)
              : null;

          return [
            symbol,
            {
              industry:
                profile.status === 'fulfilled'
                  ? (profile.value.data?.industry ?? null)
                  : null,
              beta: beta !== null && Number.isFinite(beta) ? beta : null,
            },
          ];
        },
      ),
    );

    return { info: new Map(entries), stale };
  }
}
