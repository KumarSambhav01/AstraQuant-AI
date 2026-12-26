import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Interval } from '@nestjs/schedule';
import { Model } from 'mongoose';

import { ConcurrencyLimiter, MarketDataService } from '../market-data';

import { quotePrice } from './alert-rules';
import { ALERT_CHECK, AlertStatus } from './alerts.constants';
import { AlertsService, StoredAlert } from './alerts.service';
import { PriceAlert, PriceAlertDocument } from './schemas/price-alert.schema';

export interface AlertCheckSummary {
  symbols: number;
  quoted: number;
  /** Symbols whose quote failed (only those are skipped). */
  failed: string[];
  fired: number;
  /** Finnhub said 429: the rest of the run was left for the next one. */
  rateLimited: boolean;
}

const isRateLimit = (error: unknown): boolean =>
  error instanceof HttpException &&
  error.getStatus() === (HttpStatus.TOO_MANY_REQUESTS as number);

const describe = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Checks active price alerts about every 5 minutes while the backend runs.
 * One quote per distinct symbol per run (through MarketDataService, so its
 * Finnhub limiter, cache and 429 cooldown apply), least recently checked
 * symbols first, at most ALERT_CHECK.MAX_SYMBOLS_PER_RUN. Runs never
 * overlap: a tick that finds one still going is skipped.
 */
@Injectable()
export class AlertCheckerService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(AlertCheckerService.name);
  private running = false;
  private startupTimer: NodeJS.Timeout | null = null;

  constructor(
    @InjectModel(PriceAlert.name)
    private readonly alertModel: Model<PriceAlertDocument>,
    private readonly alertsService: AlertsService,
    private readonly marketDataService: MarketDataService,
  ) {}

  /**
   * A free host sleeps when idle, so alerts may be overdue on wake-up: check
   * shortly after starting instead of a full interval later.
   */
  onApplicationBootstrap(): void {
    this.startupTimer = setTimeout(
      () => void this.runOnce(),
      ALERT_CHECK.STARTUP_DELAY_MS,
    );
    this.startupTimer.unref();
  }

  onApplicationShutdown(): void {
    if (this.startupTimer) clearTimeout(this.startupTimer);
  }

  @Interval('price-alerts', ALERT_CHECK.INTERVAL_MS)
  async handleInterval(): Promise<void> {
    await this.runOnce();
  }

  /** Null when skipped (a run is in progress) or when the run failed. */
  async runOnce(): Promise<AlertCheckSummary | null> {
    if (this.running) {
      this.logger.warn('Previous price-alert check still running; skipped');
      return null;
    }

    this.running = true;

    try {
      const summary = await this.checkAll();

      if (summary.symbols > 0) {
        this.logger.log(
          `Price alerts: ${summary.quoted}/${summary.symbols} symbols quoted, ${summary.fired} fired${summary.failed.length ? `, failed: ${summary.failed.join(', ')}` : ''}${summary.rateLimited ? ' (rate limited)' : ''}`,
        );
      }

      return summary;
    } catch (error: unknown) {
      this.logger.error(`Price-alert check failed: ${describe(error)}`);
      return null;
    } finally {
      this.running = false;
    }
  }

  private async checkAll(): Promise<AlertCheckSummary> {
    const symbols = await this.symbolsToCheck();
    const summary: AlertCheckSummary = {
      symbols: symbols.length,
      quoted: 0,
      failed: [],
      fired: 0,
      rateLimited: false,
    };
    const limiter = new ConcurrencyLimiter(ALERT_CHECK.CONCURRENCY);

    await Promise.all(
      symbols.map((symbol) =>
        limiter.run(async () => {
          if (summary.rateLimited) return;

          await this.checkSymbol(symbol, summary);
        }),
      ),
    );

    return summary;
  }

  /** Distinct symbols of active alerts, least recently checked first. */
  private async symbolsToCheck(): Promise<string[]> {
    const rows = await this.alertModel
      .aggregate<{ _id: string }>([
        { $match: { status: AlertStatus.ACTIVE } },
        { $group: { _id: '$symbol', lastCheckedAt: { $min: '$lastCheckedAt' } } },
        { $sort: { lastCheckedAt: 1, _id: 1 } },
        { $limit: ALERT_CHECK.MAX_SYMBOLS_PER_RUN },
      ])
      .exec();

    return rows.map((row) => row._id);
  }

  private async checkSymbol(
    symbol: string,
    summary: AlertCheckSummary,
  ): Promise<void> {
    let price;
    let currency = 'USD';

    try {
      const quote = await this.marketDataService.getQuote(symbol);

      // A saved (stale) Indian quote is an old price: never fire on it.
      if (quote.stale) throw new Error('only a saved price is available');

      price = quotePrice(quote.price);
      currency = quote.currency ?? 'USD';

      if (!price) throw new Error('no usable price');
    } catch (error: unknown) {
      summary.failed.push(symbol);

      if (isRateLimit(error)) {
        // Not this symbol's fault: keep its place in the queue.
        summary.rateLimited = true;
      } else {
        // Moved to the back so a symbol that keeps failing can't starve others.
        this.logger.warn(`Alert quote for ${symbol} failed: ${describe(error)}`);
        await this.markChecked(symbol);
      }

      return;
    }

    summary.quoted += 1;

    try {
      const alerts = await this.alertModel
        .find({ symbol, status: AlertStatus.ACTIVE })
        .lean<StoredAlert[]>()
        .exec();

      summary.fired += await this.alertsService.evaluate(
        alerts,
        price,
        currency,
      );
    } catch (error: unknown) {
      this.logger.error(`Alert check for ${symbol} failed: ${describe(error)}`);
    }

    await this.markChecked(symbol);
  }

  private async markChecked(symbol: string): Promise<void> {
    try {
      await this.alertModel
        .updateMany(
          { symbol, status: AlertStatus.ACTIVE },
          { $set: { lastCheckedAt: new Date() } },
        )
        .exec();
    } catch (error: unknown) {
      this.logger.warn(`Could not record check of ${symbol}: ${describe(error)}`);
    }
  }
}
