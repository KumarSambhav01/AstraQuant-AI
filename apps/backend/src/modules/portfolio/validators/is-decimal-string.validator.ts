import { Decimal } from 'decimal.js';
import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

interface IsDecimalStringOptions {
  /** Maximum digits allowed after the decimal point. */
  maxDecimals: number;
  /** Allow "0" (e.g. fees). Negative values are always rejected. */
  allowZero?: boolean;
}

/**
 * Validates a plain, non-negative decimal string such as "10", "0.5" or "187.2345".
 * Strings (not JSON numbers) are required so no precision is lost before
 * the value reaches decimal.js.
 */
export function IsDecimalString(
  options: IsDecimalStringOptions,
  validationOptions?: ValidationOptions,
) {
  const pattern = new RegExp(
    `^\\d{1,15}(\\.\\d{1,${options.maxDecimals}})?$`,
  );

  return (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'isDecimalString',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string' || !pattern.test(value)) {
            return false;
          }

          const decimal = new Decimal(value);

          return options.allowZero
            ? !decimal.isNegative()
            : decimal.greaterThan(0);
        },
        defaultMessage(args: ValidationArguments): string {
          const sign = options.allowZero ? 'non-negative' : 'positive';

          return `${args.property} must be a ${sign} decimal string with at most ${options.maxDecimals} decimal places`;
        },
      },
    });
  };
}
