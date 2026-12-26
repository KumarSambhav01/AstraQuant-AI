export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

export const CACHE_TTL = {
  MARKET_QUOTE: 300,
  NEWS: 600,
} as const;
