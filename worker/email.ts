/**
 * Owner alert email adapter.
 * Disabled by default (EMAIL_ENABLED !== 'true').
 *
 * Supports:
 * - Resend REST API (`POST https://api.resend.com/emails`) with `Idempotency-Key`
 * - Local dev mail sink (`DEV_MAIL_SINK_URL`) strictly for local testing
 *
 * Never sends autoresponders, SMS, or marketing subscriptions.
 * A failed alert NEVER fails or repeats the visitor's saved request.
 */

import { STUCK_OPTIONS } from '../src/content/site';
import { escapeHtml, sanitizeForEmail } from '../src/lib/validation';
import type { Env } from './security';

export interface LeadAlertPayload {
  notificationId: string;
  leadId: string;
  createdAt: string;
  firstName: string;
  email: string;
  profileOrUrl: string;
  stuckReason: string;
  campaignSource: string;
  idempotencyKey: string;
}

export interface EmailSendResult {
  sent: boolean;
  providerMessageId: string | null;
  error: string | null;
}

const STUCK_LABEL_MAP = new Map<string, string>(
  STUCK_OPTIONS.map((option) => [option.value, option.label]),
);

function buildAlertContent(lead: LeadAlertPayload) {
  const firstName = sanitizeForEmail(lead.firstName);
  const email = sanitizeForEmail(lead.email);
  const profileOrUrl = sanitizeForEmail(lead.profileOrUrl);
  const stuckLabel = sanitizeForEmail(
    STUCK_LABEL_MAP.get(lead.stuckReason) || lead.stuckReason || 'Not specified',
  );
  const source = sanitizeForEmail(lead.campaignSource || 'Direct / unspecified');

  const subject = 'New funnel review request';

  const text = [
    'A new funnel review request has been saved in SignToScale.',
    '',
    `Lead ID: ${lead.leadId}`,
    `Submitted (UTC): ${lead.createdAt}`,
    `First name: ${firstName}`,
    `Email: ${email}`,
    `Instagram / Website: ${profileOrUrl}`,
    `Stuck on: ${stuckLabel}`,
    `Source: ${source}`,
    '',
    'To mark contacted or delete, use the owner CLI script (`npm run leads:list`).',
  ].join('\n');

  const html = [
    '<div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #0E1311; line-height: 1.5; max-width: 560px;">',
    '<h2 style="font-size: 18px; margin: 0 0 12px;">New funnel review request</h2>',
    '<p style="margin: 0 0 16px;">A new request has been saved in the SignToScale database.</p>',
    '<table style="border-collapse: collapse; width: 100%; font-size: 14px;">',
    `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8; font-weight: 600;">Lead ID</td><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8;">${escapeHtml(lead.leadId)}</td></tr>`,
    `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8; font-weight: 600;">Submitted (UTC)</td><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8;">${escapeHtml(lead.createdAt)}</td></tr>`,
    `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8; font-weight: 600;">First name</td><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8;">${escapeHtml(firstName)}</td></tr>`,
    `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8; font-weight: 600;">Email</td><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8;">${escapeHtml(email)}</td></tr>`,
    `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8; font-weight: 600;">Instagram / Website</td><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8;">${escapeHtml(profileOrUrl)}</td></tr>`,
    `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8; font-weight: 600;">Stuck on</td><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8;">${escapeHtml(stuckLabel)}</td></tr>`,
    `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8; font-weight: 600;">Source</td><td style="padding: 6px 8px; border-bottom: 1px solid #d5ddd8;">${escapeHtml(source)}</td></tr>`,
    '</table>',
    '</div>',
  ].join('');

  return { subject, text, html };
}

export async function sendOwnerAlert(
  env: Env,
  lead: LeadAlertPayload,
): Promise<EmailSendResult> {
  if (env.EMAIL_ENABLED !== 'true') {
    return { sent: false, providerMessageId: null, error: null };
  }

  const from = sanitizeForEmail(env.EMAIL_FROM ?? '');
  const to = sanitizeForEmail(env.EMAIL_TO ?? '');
  if (!from || !to) {
    return { sent: false, providerMessageId: null, error: 'email_config_incomplete' };
  }

  const provider = (env.EMAIL_PROVIDER ?? 'resend').trim().toLowerCase();
  const { subject, text, html } = buildAlertContent(lead);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    if (provider === 'sink') {
      const sinkUrl = env.DEV_MAIL_SINK_URL?.trim() ?? '';
      if (!sinkUrl) {
        return { sent: false, providerMessageId: null, error: 'sink_url_missing' };
      }
      // Restrict dev sink strictly to loopback origins.
      const parsed = new URL(sinkUrl);
      if (
        parsed.hostname !== '127.0.0.1' &&
        parsed.hostname !== 'localhost' &&
        parsed.hostname !== '[::1]'
      ) {
        return { sent: false, providerMessageId: null, error: 'sink_must_be_loopback' };
      }
      const res = await fetch(parsed.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': lead.idempotencyKey,
        },
        body: JSON.stringify({ from, to: [to], subject, text, html }),
        signal: controller.signal,
      });
      if (!res.ok) {
        return { sent: false, providerMessageId: null, error: `sink_http_${res.status}` };
      }
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return {
        sent: true,
        providerMessageId: typeof data.id === 'string' ? data.id : null,
        error: null,
      };
    }

    if (provider === 'resend') {
      const apiKey = env.RESEND_API_KEY?.trim() ?? '';
      if (!apiKey) {
        return { sent: false, providerMessageId: null, error: 'resend_key_missing' };
      }
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': lead.idempotencyKey,
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          text,
          html,
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        return { sent: false, providerMessageId: null, error: `resend_http_${res.status}` };
      }
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return {
        sent: true,
        providerMessageId: typeof data.id === 'string' ? data.id : null,
        error: null,
      };
    }

    return { sent: false, providerMessageId: null, error: 'unsupported_provider' };
  } catch {
    return { sent: false, providerMessageId: null, error: 'network_or_timeout' };
  } finally {
    clearTimeout(timeout);
  }
}
