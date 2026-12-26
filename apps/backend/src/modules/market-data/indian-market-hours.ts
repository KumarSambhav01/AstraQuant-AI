/**
 * NSE/BSE regular session: Monday–Friday 09:15–15:30 IST (UTC+5:30, no
 * daylight saving). Exchange holidays aren't known here, so a holiday
 * counts as a trading day: at worst a few extra quote refreshes.
 */

const IST_OFFSET_MS = (5 * 60 + 30) * 60_000;
const OPEN_MINUTE = 9 * 60 + 15;
const CLOSE_MINUTE = 15 * 60 + 30;
const DAY_MS = 24 * 60 * 60_000;

export const INDIAN_QUOTE_CACHE = {
  /** While the market is open. */
  OPEN_TTL_SECONDS: 15 * 60,
  /** Never cache for less than this, even just before the open. */
  MIN_TTL_SECONDS: 60,
} as const;

/** Wall-clock parts of `now` in India. */
function istParts(now: Date): { day: number; minute: number; midnightUtcMs: number } {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const minute = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const midnightIstAsUtc = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());

  return {
    day: ist.getUTCDay(),
    minute,
    // The real UTC instant of today's IST midnight.
    midnightUtcMs: midnightIstAsUtc - IST_OFFSET_MS,
  };
}

const isWeekday = (day: number): boolean => day >= 1 && day <= 5;

/** True during the regular NSE session. */
export function isIndianMarketOpen(now: Date = new Date()): boolean {
  const { day, minute } = istParts(now);

  return isWeekday(day) && minute >= OPEN_MINUTE && minute < CLOSE_MINUTE;
}

/** The next session open strictly after `now` (or `now`'s session open if still ahead today). */
export function nextIndianMarketOpen(now: Date = new Date()): Date {
  const { day, minute, midnightUtcMs } = istParts(now);
  let offsetDays = isWeekday(day) && minute < OPEN_MINUTE ? 0 : 1;

  while (!isWeekday((day + offsetDays) % 7)) offsetDays += 1;

  return new Date(midnightUtcMs + offsetDays * DAY_MS + OPEN_MINUTE * 60_000);
}

/**
 * How long an Indian quote stays fresh: 15 minutes while NSE is open,
 * otherwise until the next open (prices don't move while it's closed).
 */
export function indianQuoteTtlSeconds(now: Date = new Date()): number {
  if (isIndianMarketOpen(now)) return INDIAN_QUOTE_CACHE.OPEN_TTL_SECONDS;

  const untilOpen = Math.ceil((nextIndianMarketOpen(now).getTime() - now.getTime()) / 1000);

  return Math.max(INDIAN_QUOTE_CACHE.MIN_TTL_SECONDS, untilOpen);
}
