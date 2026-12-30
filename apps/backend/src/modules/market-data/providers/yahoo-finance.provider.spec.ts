import { HttpException, NotFoundException } from '@nestjs/common';

import { YahooFinanceProvider } from './yahoo-finance.provider';

const json = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

const chart = (meta: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  chart: { result: [{ meta, ...extra }], error: null },
});

describe('YahooFinanceProvider', () => {
  const realFetch = global.fetch;

  afterEach(() => {
    global.fetch = realFetch;
  });

  it('builds an INR quote from the chart endpoint', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      json(
        200,
        chart(
          {
            currency: 'INR',
            regularMarketPrice: 1228.800048828125,
            chartPreviousClose: 1235,
            regularMarketDayHigh: 1235.6,
            regularMarketDayLow: 1223,
            regularMarketTime: 1798106887,
          },
          { indicators: { quote: [{ open: [1235] }] } },
        ),
      ),
    );

    global.fetch = fetchMock;

    const quote = await new YahooFinanceProvider().getQuote('RELIANCE.NS');

    expect(quote).toEqual({
      symbol: 'RELIANCE.NS',
      price: 1228.8,
      change: -6.2,
      changePercent: -0.502,
      high: 1235.6,
      low: 1223,
      open: 1235,
      previousClose: 1235,
      timestamp: 1798106887,
      currency: 'INR',
      exchange: 'NSE',
    });

    const url = new URL(String(fetchMock.mock.calls[0][0]));

    expect(url.pathname).toBe('/v8/finance/chart/RELIANCE.NS');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      signal: expect.anything(),
    });
  });

  it('turns a 404 into "unknown symbol" and a 429 into a rate limit', async () => {
    const provider = new YahooFinanceProvider();

    global.fetch = jest.fn().mockResolvedValue(json(404, { chart: { result: null } }));
    await expect(provider.getQuote('NOPE.NS')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    global.fetch = jest.fn().mockResolvedValue(json(429, {}));
    await expect(provider.getQuote('TCS.NS')).rejects.toMatchObject({
      status: 429,
    });
  });

  it('backs off longer after each 429 and resets after a success', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-23T05:30:00Z') });

    try {
      const provider = new YahooFinanceProvider();
      const fetchMock = jest.fn().mockResolvedValue(json(429, {}));

      global.fetch = fetchMock;
      await expect(provider.getQuote('TCS.NS')).rejects.toMatchObject({ status: 429 });

      // Within the first 15 s pause: fails fast without calling Yahoo.
      jest.advanceTimersByTime(14_000);
      await expect(provider.getQuote('TCS.NS')).rejects.toMatchObject({ status: 429 });
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Second 429 doubles the pause to 30 s.
      jest.advanceTimersByTime(2_000);
      await expect(provider.getQuote('TCS.NS')).rejects.toMatchObject({ status: 429 });
      jest.advanceTimersByTime(29_000);
      await expect(provider.getQuote('TCS.NS')).rejects.toMatchObject({ status: 429 });
      expect(fetchMock).toHaveBeenCalledTimes(2);

      // A success resets the back-off: the next 429 pauses 15 s again.
      jest.advanceTimersByTime(2_000);
      fetchMock.mockResolvedValueOnce(json(200, chart({ currency: 'INR', regularMarketPrice: 10, chartPreviousClose: 9 })));
      await expect(provider.getQuote('TCS.NS')).resolves.toMatchObject({ price: 10 });
      await expect(provider.getQuote('TCS.NS')).rejects.toMatchObject({ status: 429 });
      jest.advanceTimersByTime(16_000);
      await provider.getQuote('TCS.NS').catch(() => undefined);
      expect(fetchMock).toHaveBeenCalledTimes(5);
    } finally {
      jest.useRealTimers();
    }
  });

  it('turns a timeout into 504', async () => {
    const timeout = new Error('timed out');

    timeout.name = 'TimeoutError';
    global.fetch = jest.fn().mockRejectedValue(timeout);

    const error = await new YahooFinanceProvider()
      .getQuote('TCS.NS')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(504);
  });

  it('keeps only valid closes in the history', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      json(
        200,
        chart(
          { currency: 'INR' },
          {
            timestamp: [1, 2, 3],
            indicators: { quote: [{ close: [100.5, null, 102] }] },
          },
        ),
      ),
    );

    await expect(
      new YahooFinanceProvider().getHistory('TCS.NS', '5Y'),
    ).resolves.toEqual({
      symbol: 'TCS.NS',
      currency: 'INR',
      range: '5Y',
      interval: '1wk',
      points: [
        { time: 1, close: 100.5 },
        { time: 3, close: 102 },
      ],
    });
  });

  it('builds company facts, leaving returns empty for time before listing', async () => {
    const day = 86_400;
    const now = 1_798_624_803;
    // Listed 60 days ago: 1M exists, 3M/6M/1Y do not.
    const timestamp = Array.from({ length: 61 }, (_, i) => now - (60 - i) * day);

    global.fetch = jest.fn((url: URL) =>
      Promise.resolve(
        String(url).includes('/search')
          ? json(200, {
              quotes: [
                { symbol: 'OTHER.NS', sector: 'Wrong' },
                { symbol: 'JPL.NS', sector: 'Technology', industry: 'Software' },
              ],
            })
          : json(
              200,
              chart(
                {
                  currency: 'INR',
                  regularMarketPrice: 110,
                  regularMarketTime: now,
                  firstTradeDate: now - 60 * day,
                  fiftyTwoWeekHigh: 150,
                  fiftyTwoWeekLow: 90,
                  longName: 'Jio Platforms Limited',
                },
                {
                  timestamp,
                  indicators: {
                    quote: [
                      {
                        close: timestamp.map(() => 100),
                        volume: timestamp.map((_, i) => (i === 0 ? null : 1000)),
                      },
                    ],
                  },
                },
              ),
            ),
      ),
    ) as never;

    await expect(new YahooFinanceProvider().getCompany('JPL.NS')).resolves.toMatchObject({
      name: 'Jio Platforms Limited',
      exchange: 'NSE',
      currency: 'INR',
      sector: 'Technology',
      industry: 'Software',
      week52High: 150,
      week52Low: 90,
      averageVolume: 1000,
      returns: { m1: 10, m3: null, m6: null, y1: null },
    });
  });

  it('still answers when the sector lookup fails', async () => {
    global.fetch = jest.fn((url: URL) =>
      Promise.resolve(
        String(url).includes('/search') ? json(500, {}) : json(200, chart({ regularMarketPrice: 5 })),
      ),
    ) as never;

    await expect(new YahooFinanceProvider().getCompany('KROSS.NS')).resolves.toMatchObject({
      symbol: 'KROSS.NS',
      sector: null,
      week52High: null,
      averageVolume: null,
    });
  });

  it('searches NSE/BSE equities only, with exchange labels', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      json(200, {
        quotes: [
          { symbol: 'TMCV.NS', longname: 'Tata Motors Limited', quoteType: 'EQUITY' },
          { symbol: 'TMCV.BO', shortname: 'Tata Motors', quoteType: 'EQUITY' },
          { symbol: 'TTM', longname: 'Tata Motors ADR', quoteType: 'EQUITY' },
          { symbol: 'TATA.NS', longname: 'A fund', quoteType: 'MUTUALFUND' },
        ],
      }),
    );

    await expect(new YahooFinanceProvider().search('tata motors')).resolves.toEqual([
      { symbol: 'TMCV.NS', name: 'Tata Motors Limited', exchange: 'NSE', type: 'Equity' },
      { symbol: 'TMCV.BO', name: 'Tata Motors', exchange: 'BSE', type: 'Equity' },
    ]);
  });
});
