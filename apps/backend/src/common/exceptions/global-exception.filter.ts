import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

import { describeError } from '../utils/error-text';
import { ErrorResponse } from './error-response.interface';

/** MongoDB unreachable (the driver keeps reconnecting meanwhile). */
export const isDatabaseUnavailable = (exception: unknown): boolean =>
  exception instanceof Error &&
  (/^Mongo(ServerSelection|Network|NetworkTimeout|NotConnected|TopologyClosed)Error$/.test(
    exception.name,
  ) ||
    /buffering timed out/i.test(exception.message));

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();

    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal Server Error';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();

      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
        error = exception.name;
      } else if (typeof exceptionResponse === 'object') {
        const res = exceptionResponse as {
          message?: string | string[];
          error?: string;
        };

        message = res.message ?? message;
        error = res.error ?? exception.name;
      }
    } else if (isDatabaseUnavailable(exception)) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      error = 'Service Unavailable';
      message = 'The database is temporarily unavailable. Please try again shortly.';
      this.logger.warn(`Database unavailable on ${request.method} ${request.path}`);
    } else {
      // The client only ever gets the generic 500 message; details stay in the log.
      this.logger.error(
        `Unhandled error on ${request.method} ${request.path}: ${describeError(exception)}`,
      );
    }

    const body: ErrorResponse = {
      success: false,
      statusCode: status,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    response.status(status).json(body);
  }
}