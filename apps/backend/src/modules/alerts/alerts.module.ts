import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { MarketDataModule } from '../market-data';
import { NotificationsModule } from '../notifications';
import { UserModule } from '../users';

import { AlertCheckerService } from './alert-checker.service';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';
import { PriceAlert, PriceAlertSchema } from './schemas/price-alert.schema';

/** Needs ScheduleModule.forRoot() in AppModule for the 5-minute check. */
@Module({
  imports: [
    AuthModule,
    UserModule,
    MarketDataModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: PriceAlert.name, schema: PriceAlertSchema },
    ]),
  ],
  controllers: [AlertsController],
  providers: [AlertsService, AlertCheckerService, JwtAuthGuard],
  exports: [AlertsService],
})
export class AlertsModule {}
