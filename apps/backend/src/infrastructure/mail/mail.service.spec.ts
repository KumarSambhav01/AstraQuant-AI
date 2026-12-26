const env: Record<string, string | undefined> = {};

jest.mock('@astraquant/shared-config', () => ({ env, corsOrigins: ['https://app.test'] }));

import { MailService, parseSender } from './mail.service';

const message = {
  to: 'ada@example.com',
  subject: 'Hi',
  text: 'Hello <b>Ada</b>',
  link: { label: 'Open', url: 'https://app.test/x#token=T' },
};

describe('MailService', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({ ok: true });
    global.fetch = fetchMock;
    Object.assign(env, { BREVO_API_KEY: undefined, RESEND_API_KEY: undefined, MAIL_FROM: 'Astra <a@b.co>' });
  });

  it('is off without a key and never calls out', async () => {
    const mail = new MailService();

    expect(mail.isConfigured()).toBe(false);
    expect(await mail.send(message)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['BREVO_API_KEY', 'api.brevo.com'],
    ['RESEND_API_KEY', 'api.resend.com'],
  ])('sends with %s and escapes HTML', async (key, host) => {
    env[key] = 'k';
    expect(await new MailService().send(message)).toBe(true);

    const [url, init] = fetchMock.mock.calls[0] as [string, { body: string }];

    expect(new URL(url).host).toBe(host);
    expect(init.body).toContain('Hello &lt;b&gt;Ada');
  });

  it('returns false instead of throwing when the provider fails', async () => {
    env.BREVO_API_KEY = 'k';
    fetchMock.mockRejectedValue(new Error('down'));
    expect(await new MailService().send(message)).toBe(false);
  });

  it('reads the sender with or without a name', () => {
    expect(parseSender('Astra <a@b.co>')).toEqual({ name: 'Astra', email: 'a@b.co' });
    expect(parseSender('a@b.co').email).toBe('a@b.co');
  });
});
