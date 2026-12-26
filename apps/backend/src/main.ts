import { Logger, LogLevel, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { corsOrigins, env } from '@astraquant/shared-config';
import { GlobalExceptionFilter } from './common/exceptions';
import { ResponseInterceptor } from './common/interceptors';
import { describeError } from './common/utils';

import { AppModule } from './app.module';

const isProduction = env.NODE_ENV === 'production';
const processLogger = new Logger('Process');

// A stray rejection or exception is logged, never allowed to stop the server.
process.on('unhandledRejection', (reason: unknown) => {
  processLogger.error(`Unhandled promise rejection: ${describeError(reason)}`);
});
process.on('uncaughtException', (error: Error) => {
  processLogger.error(`Uncaught exception: ${describeError(error)}`);
});

/** Headers for a JSON API (what helmet would set, without the dependency). */
function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

  if (isProduction) {
    // Swagger (inline scripts) is off in production, so the API can forbid everything.
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
}

function setupSwagger(app: NestExpressApplication): void {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('AstraQuant AI API')
    .setDescription('Production-grade AI-powered Financial Intelligence Platform API')
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter JWT access token',
      },
      'JWT',
    )
    .build();

  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig), {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: 'none',
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
    customSiteTitle: 'AstraQuant AI API Docs',
  });
}

async function bootstrap(): Promise<void> {
  const logLevels: LogLevel[] = isProduction
    ? ['log', 'warn', 'error', 'fatal']
    : ['log', 'warn', 'error', 'fatal', 'debug', 'verbose'];
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: logLevels,
  });
  const logger = new Logger('Bootstrap');

  // Render (and most hosts) sit one proxy in front: req.ip = the real client.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeaders);

  app.setGlobalPrefix('api');

  // Only the configured frontends. In development, no list = any localhost origin.
  app.enableCors({
    origin:
      corsOrigins.length > 0
        ? corsOrigins
        : isProduction
          ? false
          : /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: true,
    }),
  );

  app.useGlobalFilters(new GlobalExceptionFilter());

  app.useGlobalInterceptors(new ResponseInterceptor());

  if (!isProduction) setupSwagger(app);

  // SIGTERM on redeploy: stop accepting requests, then close Mongo, Redis, intervals.
  app.enableShutdownHooks();

  await app.listen(env.PORT, '0.0.0.0');

  logger.log(`AstraQuant backend listening on port ${env.PORT} (prefix /api)`);

  if (!isProduction) {
    logger.log(`Swagger documentation: http://localhost:${env.PORT}/api/docs`);
  }
}

bootstrap().catch((error: unknown) => {
  processLogger.error(`Startup failed: ${describeError(error)}`);
  process.exit(1);
});
