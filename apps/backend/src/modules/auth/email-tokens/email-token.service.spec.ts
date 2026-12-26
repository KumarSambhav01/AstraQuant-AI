import { InMemoryModel } from '../../../../test/support/in-memory-model';
import { EmailTokenPurpose } from './email-token.schema';
import { EmailTokenService } from './email-token.service';

const USER = '6765a1f0c2b1a2d3e4f50617';
const { RESET_PASSWORD, VERIFY_EMAIL } = EmailTokenPurpose;

describe('EmailTokenService', () => {
  it('stores only a hash, works once and only for its purpose', async () => {
    const model = new InMemoryModel();
    const service = new EmailTokenService(model as never);
    const token = await service.issue(USER, RESET_PASSWORD);

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(model.rows)).not.toContain(token);
    expect(await service.consume(token, VERIFY_EMAIL)).toBeNull();
    expect(await service.consume(token, RESET_PASSWORD)).toBe(USER);
    expect(await service.consume(token, RESET_PASSWORD)).toBeNull();
  });

  it('refuses an expired link and one replaced by a newer link', async () => {
    const model = new InMemoryModel();
    const service = new EmailTokenService(model as never);
    const first = await service.issue(USER, RESET_PASSWORD);
    const second = await service.issue(USER, RESET_PASSWORD);

    expect(await service.consume(first, RESET_PASSWORD)).toBeNull();
    model.rows[0].expiresAt = new Date(Date.now() - 1);
    expect(await service.consume(second, RESET_PASSWORD)).toBeNull();
  });
});
