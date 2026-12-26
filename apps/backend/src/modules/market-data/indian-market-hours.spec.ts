import {
  indianQuoteTtlSeconds,
  isIndianMarketOpen,
  nextIndianMarketOpen,
} from './indian-market-hours';

/** An IST wall-clock time as a Date (IST = UTC+5:30). */
const ist = (iso: string) => new Date(`${iso}+05:30`);

describe('Indian market hours', () => {
  it('is open 09:15–15:30 IST on weekdays only', () => {
    expect(isIndianMarketOpen(ist('2026-12-23T09:14:59'))).toBe(false);
    expect(isIndianMarketOpen(ist('2026-12-23T09:15:00'))).toBe(true);
    expect(isIndianMarketOpen(ist('2026-12-23T15:29:59'))).toBe(true);
    expect(isIndianMarketOpen(ist('2026-12-23T15:30:00'))).toBe(false);
    expect(isIndianMarketOpen(ist('2026-12-26T11:00:00'))).toBe(false); // Saturday
  });

  it('finds the next open across nights and weekends', () => {
    expect(nextIndianMarketOpen(ist('2026-12-23T08:00:00'))).toEqual(ist('2026-12-23T09:15:00'));
    expect(nextIndianMarketOpen(ist('2026-12-23T16:00:00'))).toEqual(ist('2026-12-24T09:15:00'));
    expect(nextIndianMarketOpen(ist('2026-12-25T16:00:00'))).toEqual(ist('2026-12-28T09:15:00')); // Fri → Mon
    expect(nextIndianMarketOpen(ist('2026-12-27T23:00:00'))).toEqual(ist('2026-12-28T09:15:00')); // Sun → Mon
  });

  it('caches 15 minutes while open and until the next open while closed', () => {
    expect(indianQuoteTtlSeconds(ist('2026-12-23T11:00:00'))).toBe(15 * 60);
    expect(indianQuoteTtlSeconds(ist('2026-12-23T08:15:00'))).toBe(60 * 60);
    expect(indianQuoteTtlSeconds(ist('2026-12-23T09:14:30'))).toBe(60); // never under a minute
    expect(indianQuoteTtlSeconds(ist('2026-12-25T15:30:00'))).toBe((2 * 24 * 60 + 17 * 60 + 45) * 60);
  });
});
