import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { env } from '@astraquant/shared-config';
import { GlobalExceptionFilter } from './common/exceptions';
import { ResponseInterceptor } from './common/interceptors';

import { AppModule } from './app.module';

const processLogger = new Logger('Process');

// A stray rejection or exception is logged, never allowed to stop the server.
process.on('unhandledRejection', (reason: unknown) => {
  processLogger.error(
    `Unhandled promise rejection: ${reason instanceof Error ? (reason.stack ?? reason.message) : String(reason)}`,
  );
});
process.on('uncaughtException', (error: Error) => {
  processLogger.error(`Uncaught exception: ${error.stack ?? error.message}`);
});

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');

  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: true,
    }),
  );

  app.useGlobalFilters(new GlobalExceptionFilter());

  app.useGlobalInterceptors(
  new ResponseInterceptor(),
);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('AstraQuant AI API')
    .setDescription(
      'Production-grade AI-powered Financial Intelligence Platform API',
    )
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

  const swaggerDocument = SwaggerModule.createDocument(
    app,
    swaggerConfig,
  );

  SwaggerModule.setup('api/docs', app, swaggerDocument, {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: 'none',
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
    customSiteTitle: 'AstraQuant AI API Docs',
  });

  await app.listen(env.PORT);

  console.log(
    `🚀 AstraQuant Backend running at http://localhost:${env.PORT}/api`,
  );

  console.log(
    `📘 Swagger Documentation: http://localhost:${env.PORT}/api/docs`,
  );
}

bootstrap().catch((error: unknown) => {
  processLogger.error(
    `Startup failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
  );
  process.exit(1);
});