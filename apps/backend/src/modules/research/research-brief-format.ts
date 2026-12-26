import type { CompanyReportResponse } from './dto/research-response.dto';

/**
 * Display formatting for the AI brief input. The model gets figures already
 * written the way a reader expects ("$5.02T", "28.4%"), so it never has to
 * convert units (and can't get them wrong). Formatting only, no arithmetic
 * on money that is stored or returned.
 */

const MILLION = 1_000_000;

const currencyCode = (currency: string | null | undefined): string | null =>
  currency && /^[A-Z]{3}$/.test(currency) ? currency : null;

/** 5_020_000_000_000 → "$5.02T"; 159_590_000_000 → "$159.59B". */
export function compactMoney(
  value: number | null | undefined,
  currency: string | null = 'USD',
): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }

  const code = currencyCode(currency);
  const options: Intl.NumberFormatOptions = {
    notation: 'compact',
    maximumFractionDigits: 2,
  };

  try {
    return code
      ? new Intl.NumberFormat('en-US', {
          ...options,
          style: 'currency',
          currency: code,
        }).format(value)
      : new Intl.NumberFormat('en-US', options).format(value);
  } catch {
    return new Intl.NumberFormat('en-US', options).format(value);
  }
}

/** Finnhub reports market cap in millions. */
export const compactMoneyFromMillions = (
  millions: number | null | undefined,
  currency: string | null = 'USD',
): string | null =>
  millions === null || millions === undefined
    ? null
    : compactMoney(millions * MILLION, currency);

/** 52_300_000 → "52.3M". */
export function compactCount(value: number | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }

  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(value);
}

/** Already-a-percent value → "28.4%". */
export const percentText = (value: number | null | undefined): string | null =>
  value === null || value === undefined || !Number.isFinite(value)
    ? null
    : `${value.toFixed(1)}%`;

export const ratioText = (value: number | null | undefined): string | null =>
  value === null || value === undefined || !Number.isFinite(value)
    ? null
    : value.toFixed(2);

export const priceText = (
  value: number | null | undefined,
  currency: string | null = 'USD',
): string | null => {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }

  const code = currencyCode(currency);

  return code
    ? new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: code,
      }).format(value)
    : value.toFixed(2);
};

/** What the model sees: readable figures, no logos or URLs. */
export function briefFacts(report: CompanyReportResponse) {
  const { profile, metrics: m, nextEarnings } = report;
  const currency = profile?.currency ?? 'USD';
  const latest = report.recommendations?.[0] ?? null;

  return {
    profile: profile && {
      name: profile.name,
      exchange: profile.exchange,
      country: profile.country,
      industry: profile.industry,
      listedSince: profile.ipo,
      marketCap: compactMoneyFromMillions(
        profile.marketCapitalization,
        currency,
      ),
    },
    keyMetrics: m && {
      marketCap: compactMoneyFromMillions(m.marketCapitalization, currency),
      peRatioTTM: ratioText(m.peTTM),
      forwardPE: ratioText(m.forwardPE),
      priceToBook: ratioText(m.pb),
      priceToSalesTTM: ratioText(m.psTTM),
      epsTTM: priceText(m.epsTTM, currency),
      dividendYield: percentText(m.dividendYield),
      beta: ratioText(m.beta),
      week52High: priceText(m.week52High, currency),
      week52Low: priceText(m.week52Low, currency),
      revenueGrowthYoY: percentText(m.revenueGrowthTTMYoy),
      epsGrowthYoY: percentText(m.epsGrowthTTMYoy),
      grossMargin: percentText(m.grossMarginTTM),
      netProfitMargin: percentText(m.netProfitMarginTTM),
      returnOnEquity: percentText(m.roeTTM),
      currentRatio: ratioText(m.currentRatio),
      debtToEquity: ratioText(m.debtToEquity),
      averageDailyVolume10Day: m.averageVolume10Day
        ? `${compactCount(m.averageVolume10Day * MILLION)} shares`
        : null,
    },
    analystRatingsLatestMonth: latest,
    analystMonthsAvailable: report.recommendations?.length ?? 0,
    peers: report.peers,
    nextEarnings: nextEarnings && {
      date: nextEarnings.date,
      timing:
        nextEarnings.hour === 'bmo'
          ? 'before market open'
          : nextEarnings.hour === 'amc'
            ? 'after market close'
            : nextEarnings.hour === 'dmh'
              ? 'during market hours'
              : null,
      epsEstimate: priceText(nextEarnings.epsEstimate, currency),
      revenueEstimate: compactMoney(nextEarnings.revenueEstimate, currency),
    },
    unavailableParts: report.unavailable,
  };
}
