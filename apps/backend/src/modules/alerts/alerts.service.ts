import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Decimal } from 'decimal.js';
import { Connection, Model, Types } from 'mongoose';

import { MarketDataService } from '../market-data';
import { currencyForSymbol } from '../market-data/market-symbols';
import { NotificationsService, NotificationType } from '../notifications';
import { toDecimal } from '../portfolio/portfolio-decimal';

import {
  alertMessage,
  isAlertTriggered,
  normalizeTargetPrice,
  quotePrice,
} from './alert-rules';
import {
  ALERT_CHECK,
  ALERT_LIMITS,
  ALERT_NOTIFICATION_TITLE,
  AlertDirection,
  AlertStatus,
} from './alerts.constants';
import {
  AlertResponse,
  AlertsListResponse,
  ListAlertsQueryDto,
} from './dto/alert-response.dto';
import { CreateAlertDto } from './dto/create-alert.dto';
import { PriceAlert, PriceAlertDocument } from './schemas/price-alert.schema';

export interface StoredAlert {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  symbol: string;
  direction: AlertDirection;
  targetPrice: Types.Decimal128;
  /** Missing on alerts saved before currencies: USD. */
  currency?: string;
  status: AlertStatus;
  triggeredAt?: Date | null;
  triggeredPrice?: Types.Decimal128 | null;
  lastCheckedAt?: Date | null;
  createdAt: Date;
}

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { code?: unknown }).code === 11000;

const duplicateError = () =>
  new ConflictException('You already have this exact alert');

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    @InjectModel(PriceAlert.name)
    private readonly alertModel: Model<PriceAlertDocument>,
    @InjectConnection()
    private readonly connection: Connection,
    private readonly marketDataService: MarketDataService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Creates an alert for a symbol Finnhub knows, then checks it once with
   * that same quote (unless it is a stale copy), so a target that is
   * already met fires straight away.
   */
  async create(userId: string, dto: CreateAlertDto): Promise<AlertResponse> {
    const ownerId = new Types.ObjectId(userId);
    const symbol = dto.symbol.trim().toUpperCase();
    const target = normalizeTargetPrice(dto.targetPrice);
    const key = {
      userId: ownerId,
      symbol,
      direction: dto.direction,
      targetPrice: Types.Decimal128.fromString(target),
      status: AlertStatus.ACTIVE,
    };

    if (await this.alertModel.exists(key).exec()) {
      throw duplicateError();
    }

    await this.assertBelowLimit(ownerId);

    const quote = await this.quoteForNewAlert(symbol);
    const currency = quote.data.currency ?? currencyForSymbol(symbol);

    let created: PriceAlertDocument;

    try {
      created = await this.alertModel.create({ ...key, currency });
    } catch (error: unknown) {
      if (isDuplicateKeyError(error)) throw duplicateError();

      throw error;
    }

    // Creates racing past the limit check: only the alerts beyond the limit
    // (by id order, i.e. the newer ones) are removed again.
    const activeUpToThis = await this.alertModel
      .countDocuments({
        userId: ownerId,
        status: AlertStatus.ACTIVE,
        _id: { $lte: created._id },
      })
      .exec();

    if (activeUpToThis > ALERT_LIMITS.MAX_ACTIVE_PER_USER) {
      await this.alertModel.deleteOne({ _id: created._id }).exec();
      throw this.limitError();
    }

    const alert = created.toObject() as StoredAlert;
    const price = quote && !quote.stale ? quotePrice(quote.data.price) : null;

    // A failure here is logged by evaluate(); the scheduled check retries.
    if (price) await this.evaluate([alert], price, currency);

    return this.getOwned(ownerId, alert._id);
  }

  async list(
    userId: string,
    query: ListAlertsQueryDto,
  ): Promise<AlertsListResponse> {
    const ownerId = new Types.ObjectId(userId);
    const filter: Record<string, unknown> = { userId: ownerId };

    if (query.status) filter.status = query.status;

    const [items, activeCount] = await Promise.all([
      this.alertModel
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(ALERT_LIMITS.MAX_LISTED)
        .lean<StoredAlert[]>()
        .exec(),
      this.alertModel
        .countDocuments({ userId: ownerId, status: AlertStatus.ACTIVE })
        .exec(),
    ]);

    return {
      items: items.map((item) => this.toResponse(item)),
      activeCount,
      maxActive: ALERT_LIMITS.MAX_ACTIVE_PER_USER,
      checkIntervalMinutes: ALERT_CHECK.INTERVAL_MS / 60_000,
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.alertModel
      .deleteOne({ _id: this.parseId(id), userId: new Types.ObjectId(userId) })
      .exec();

    if (result.deletedCount === 0) {
      throw new NotFoundException('Alert not found');
    }
  }

  /**
   * Fires every alert in `alerts` whose target `price` meets. Returns how
   * many this call fired (alerts another run claimed first are skipped).
   */
  async evaluate(
    alerts: readonly StoredAlert[],
    price: Decimal,
    priceCurrency = 'USD',
  ): Promise<number> {
    let fired = 0;

    for (const alert of alerts) {
      if (alert.status !== AlertStatus.ACTIVE) continue;
      // A target is only compared with a price in the same currency.
      if ((alert.currency ?? 'USD') !== priceCurrency) continue;

      const target = toDecimal(alert.targetPrice.toString());

      if (!isAlertTriggered(alert.direction, target, price)) continue;

      try {
        if (await this.fire(alert, price)) fired += 1;
      } catch (error: unknown) {
        // Still active: the next check retries it. Other alerts go on.
        this.logger.error(
          `Firing alert ${alert._id.toString()} failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    return fired;
  }

  /**
   * Claims the alert (active → triggered) and writes its notification in
   * one transaction. The claim only matches an active alert, so a second
   * caller, even a concurrent one, gets null and notifies nobody.
   */
  async fire(alert: StoredAlert, price: Decimal): Promise<boolean> {
    const session = await this.connection.startSession();

    try {
      let claimed = false;

      await session.withTransaction(async () => {
        claimed = false;

        const updated = await this.alertModel
          .findOneAndUpdate(
            { _id: alert._id, status: AlertStatus.ACTIVE },
            {
              $set: {
                status: AlertStatus.TRIGGERED,
                triggeredAt: new Date(),
                triggeredPrice: Types.Decimal128.fromString(price.toFixed()),
              },
            },
            { new: true, session },
          )
          .lean<StoredAlert>()
          .exec();

        if (!updated) return;

        await this.notificationsService.create(
          {
            userId: updated.userId,
            type: NotificationType.PRICE_ALERT,
            title: ALERT_NOTIFICATION_TITLE(updated.symbol),
            message: alertMessage(
              updated.symbol,
              updated.direction,
              toDecimal(updated.targetPrice.toString()),
              price,
              updated.currency ?? 'USD',
            ),
            symbol: updated.symbol,
            alertId: updated._id,
          },
          session,
        );
        claimed = true;
      });

      return claimed;
    } finally {
      await session.endSession();
    }
  }

  private async assertBelowLimit(ownerId: Types.ObjectId): Promise<void> {
    const active = await this.alertModel
      .countDocuments({ userId: ownerId, status: AlertStatus.ACTIVE })
      .exec();

    if (active >= ALERT_LIMITS.MAX_ACTIVE_PER_USER) {
      throw this.limitError();
    }
  }

  private limitError(): BadRequestException {
    return new BadRequestException(
      `You can have up to ${ALERT_LIMITS.MAX_ACTIVE_PER_USER} active alerts. Delete one to add another.`,
    );
  }

  /** The symbol must exist: an unknown one is 400, provider errors pass through. */
  private async quoteForNewAlert(symbol: string) {
    try {
      return await this.marketDataService.getQuoteWithFallback(symbol);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        throw new BadRequestException(`Unknown stock symbol: ${symbol}`);
      }

      throw error;
    }
  }

  private async getOwned(
    ownerId: Types.ObjectId,
    id: Types.ObjectId,
  ): Promise<AlertResponse> {
    const alert = await this.alertModel
      .findOne({ _id: id, userId: ownerId })
      .lean<StoredAlert>()
      .exec();

    if (!alert) throw new NotFoundException('Alert not found');

    return this.toResponse(alert);
  }

  /** Malformed ids are reported like foreign ones: 404. */
  private parseId(id: string): Types.ObjectId {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw new NotFoundException('Alert not found');
    }

    return new Types.ObjectId(id);
  }

  private toResponse(alert: StoredAlert): AlertResponse {
    return {
      id: alert._id.toString(),
      symbol: alert.symbol,
      direction: alert.direction,
      targetPrice: alert.targetPrice.toString(),
      currency: alert.currency ?? 'USD',
      status: alert.status,
      triggeredAt: alert.triggeredAt ? alert.triggeredAt.toISOString() : null,
      triggeredPrice: alert.triggeredPrice
        ? alert.triggeredPrice.toString()
        : null,
      lastCheckedAt: alert.lastCheckedAt
        ? alert.lastCheckedAt.toISOString()
        : null,
      createdAt: alert.createdAt.toISOString(),
    };
  }
}
