import { Global, Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { env } from '@astraquant/shared-config';

import { AppLoggerService } from '../../common/logger';
import { DatabaseService } from './database.service';

@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: async () => ({
        uri: env.MONGODB_URI,

        maxPoolSize: 20,
        minPoolSize: 5,

        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,

        // Also on in production: a fresh Atlas database needs the unique and
        // partial indexes (duplicate alerts, documents, one notification per
        // alert) that the code relies on. Building existing ones is a no-op.
        autoIndex: true,

        // The driver reconnects by itself after a drop; these only log it.
        heartbeatFrequencyMS: 10_000,
        connectionFactory: (connection: Connection) => {
          const logger = new Logger('MongoDB');

          connection.on('disconnected', () =>
            logger.warn('MongoDB disconnected, reconnecting automatically'),
          );
          connection.on('reconnected', () => logger.log('MongoDB reconnected'));
          connection.on('error', (error: Error) =>
            logger.error(`MongoDB error: ${error.message}`),
          );

          return connection;
        },
      }),
    }),
  ],

  providers: [
    DatabaseService,
    AppLoggerService,
  ],

  exports: [
    DatabaseService,
    MongooseModule,
  ],
})
export class DatabaseModule {}