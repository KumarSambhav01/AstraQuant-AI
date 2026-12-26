import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CreateTransactionDto } from './create-transaction.dto';

const errorsFor = (body: Record<string, unknown>): string[] =>
  validateSync(plainToInstance(CreateTransactionDto, body)).map(
    (e) => e.property,
  );

const valid = { symbol: ' aapl ', type: 'BUY', quantity: '10', price: '187.25' };

describe('CreateTransactionDto', () => {
  it('accepts a valid BUY and normalises the symbol', () => {
    const dto = plainToInstance(CreateTransactionDto, valid);
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.symbol).toBe('AAPL');
  });

  it.each([
    ['quantity', '0'],
    ['quantity', '-1'],
    ['quantity', 10],
    ['quantity', '1e3'],
    ['quantity', '0.123456789'],
    ['price', '0'],
    ['fees', '-0.5'],
    ['type', 'HOLD'],
    ['symbol', 'AA$PL'],
    ['executedAt', '01/12/2026'],
  ])('rejects %s = %p', (field, value) => {
    expect(errorsFor({ ...valid, [field]: value })).toContain(field);
  });

  it('allows zero fees', () => {
    expect(errorsFor({ ...valid, fees: '0' })).toHaveLength(0);
  });
});
