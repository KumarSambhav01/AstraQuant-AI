export enum ConcentrationLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

/**
 * HHI bands on the 0–10,000 scale (the US antitrust convention):
 * below 1,500 low, 1,500–2,500 medium, above 2,500 high.
 */
export const RISK_CONCENTRATION_THRESHOLDS = {
  MEDIUM: 1500,
  HIGH: 2500,
} as const;

/** Stress scenario: the whole market (S&P 500) falls 10 %. */
export const RISK_MARKET_DROP_PERCENT = -10;

/** Single-stock scenario: the largest holding alone falls 10 %. */
export const RISK_HOLDING_DROP_PERCENT = -10;

/** Holdings whose profile has no industry. */
export const UNCLASSIFIED_INDUSTRY = 'Unclassified';

export const RISK_OUTPUT_DECIMALS = {
  MONEY: 2,
  PERCENT: 2,
  BETA: 2,
  HHI: 0,
  EFFECTIVE_HOLDINGS: 1,
} as const;
