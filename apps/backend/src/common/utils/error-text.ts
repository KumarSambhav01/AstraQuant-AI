import { env } from '@astraquant/shared-config';

/**
 * An error as one log line: the full stack in development, only
 * "Name: message" in production (stack traces stay out of hosted logs).
 */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);

  return env.NODE_ENV === 'production'
    ? `${error.name}: ${error.message}`
    : (error.stack ?? error.message);
}
