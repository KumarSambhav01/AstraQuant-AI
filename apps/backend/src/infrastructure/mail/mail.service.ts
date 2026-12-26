import { Injectable, Logger } from '@nestjs/common';

import { corsOrigins, env } from '@astraquant/shared-config';

export interface MailMessage {
  to: string;
  subject: string;
  /** Plain text; the HTML version is built from it. */
  text: string;
  link: { label: string; url: string };
}

const TIMEOUT_MS = 10_000;

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** "Name <a@b.c>" or "a@b.c". */
export function parseSender(value: string): { name: string; email: string } {
  const match = /^(.*?)<([^<>]+)>$/.exec(value.trim());

  return match
    ? { name: match[1].trim() || 'AstraQuant AI', email: match[2].trim() }
    : { name: 'AstraQuant AI', email: value.trim() };
}

/**
 * Sends email over HTTPS (Render's free plan blocks SMTP ports) through Brevo
 * or Resend, whichever key is set. Off when no key or MAIL_FROM is set.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  isConfigured(): boolean {
    return Boolean(
      (env.BREVO_API_KEY || env.RESEND_API_KEY) &&
        env.MAIL_FROM &&
        this.frontendUrl(),
    );
  }

  frontendUrl(): string {
    return (env.FRONTEND_URL ?? corsOrigins[0] ?? '').replace(/\/+$/, '');
  }

  /** Never throws and never logs the address or the link. False = not sent. */
  async send(message: MailMessage): Promise<boolean> {
    if (!this.isConfigured()) return false;

    const sender = parseSender(env.MAIL_FROM as string);
    const text = `${message.text}\n\n${message.link.label}: ${message.link.url}`;
    const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0f172a">${message.text
      .split('\n\n')
      .map((part) => `<p>${escapeHtml(part)}</p>`)
      .join(
        '',
      )}<p><a href="${escapeHtml(message.link.url)}" style="background:#1d4fb8;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">${escapeHtml(message.link.label)}</a></p></div>`;

    try {
      const response = env.BREVO_API_KEY
        ? await this.post(
            'https://api.brevo.com/v3/smtp/email',
            { 'api-key': env.BREVO_API_KEY },
            {
              sender,
              to: [{ email: message.to }],
              subject: message.subject,
              textContent: text,
              htmlContent: html,
            },
          )
        : await this.post(
            'https://api.resend.com/emails',
            { Authorization: `Bearer ${env.RESEND_API_KEY}` },
            {
              from: `${sender.name} <${sender.email}>`,
              to: [message.to],
              subject: message.subject,
              text,
              html,
            },
          );

      if (response.ok) return true;

      this.logger.error(`Email provider answered ${response.status}`);
    } catch (error: unknown) {
      this.logger.error(
        `Email could not be sent: ${error instanceof Error ? error.name : 'unknown error'}`,
      );
    }

    return false;
  }

  private post(
    url: string,
    headers: Record<string, string>,
    body: unknown,
  ): Promise<Response> {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  }
}
