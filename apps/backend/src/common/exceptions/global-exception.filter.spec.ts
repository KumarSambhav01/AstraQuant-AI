import { ArgumentsHost, NotFoundException } from '@nestjs/common';

import { GlobalExceptionFilter } from './global-exception.filter';

function host() {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const value = {
    switchToHttp: () => ({
      getRequest: () => ({ url: '/api/x', method: 'GET' }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  return { value, status, json };
}

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  it('keeps HttpException status and message', () => {
    const h = host();

    filter.catch(new NotFoundException('nope'), h.value);

    expect(h.status).toHaveBeenCalledWith(404);
    expect(h.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, statusCode: 404, message: 'nope' }),
    );
  });

  it('maps an unreachable MongoDB to 503 instead of 500', () => {
    const h = host();
    const error = new Error('Server selection timed out after 5000 ms');

    error.name = 'MongoServerSelectionError';
    filter.catch(error, h.value);

    expect(h.status).toHaveBeenCalledWith(503);
  });

  it('maps a mongoose buffering timeout to 503', () => {
    const h = host();

    filter.catch(
      new Error('Operation `users.findOne()` buffering timed out after 10000ms'),
      h.value,
    );

    expect(h.status).toHaveBeenCalledWith(503);
  });

  it('answers any other error with 500 and the standard envelope', () => {
    const h = host();

    filter.catch(new TypeError('boom'), h.value);

    expect(h.status).toHaveBeenCalledWith(500);
    expect(h.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, statusCode: 500, path: '/api/x' }),
    );
  });
});
