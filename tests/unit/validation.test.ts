import { describe, expect, it } from 'vitest';
import {
  cleanSingleLine,
  escapeHtml,
  normalizeProfileOrUrl,
  sanitizeCampaignSource,
  sanitizeForEmail,
  sanitizeStuckReason,
  sanitizeSubmissionKey,
  validateEmail,
  validateFirstName,
  validateReviewInput,
} from '../../src/lib/validation';

describe('validateFirstName', () => {
  it('accepts Unicode names and legitimate punctuation', () => {
    expect(validateFirstName('Manish')).toBeNull();
    expect(validateFirstName("O'Connor")).toBeNull();
    expect(validateFirstName('José-María')).toBeNull();
    expect(validateFirstName('Søren Jr.')).toBeNull();
    expect(validateFirstName('  Priya  ')).toBeNull();
  });

  it('rejects empty, punctuation-only, HTML brackets, and overlong names', () => {
    expect(validateFirstName('')).toBeTruthy();
    expect(validateFirstName('   ')).toBeTruthy();
    expect(validateFirstName('12345')).toBeTruthy();
    expect(validateFirstName('---')).toBeTruthy();
    expect(validateFirstName('<script>')).toBeTruthy();
    expect(validateFirstName('A'.repeat(81))).toBeTruthy();
  });
});

describe('validateEmail', () => {
  it('accepts standard email addresses', () => {
    expect(validateEmail('coach@example.com')).toBeNull();
    expect(validateEmail('  First.Last+tag@Sub.Example.CO.UK  ')).toBeNull();
  });

  it('rejects malformed or overlong emails', () => {
    expect(validateEmail('')).toBeTruthy();
    expect(validateEmail('not-an-email')).toBeTruthy();
    expect(validateEmail('a@b')).toBeTruthy();
    expect(validateEmail('.bad@example.com')).toBeTruthy();
    expect(validateEmail('bad..dot@example.com')).toBeTruthy();
    expect(validateEmail('bad@example..com')).toBeTruthy();
    expect(validateEmail('bad@-example.com')).toBeTruthy();
    expect(validateEmail('bad@example.c')).toBeTruthy();
    expect(validateEmail(`${'a'.repeat(250)}@example.com`)).toBeTruthy();
  });
});

describe('normalizeProfileOrUrl', () => {
  it('accepts valid Instagram handles', () => {
    expect(normalizeProfileOrUrl('@coachalex')).toEqual({
      valid: true,
      normalized: '@coachalex',
    });
    expect(normalizeProfileOrUrl('@fit.coach_99')).toEqual({
      valid: true,
      normalized: '@fit.coach_99',
    });
  });

  it('accepts public http(s) URLs and bare public domains', () => {
    expect(normalizeProfileOrUrl('yoursite.com')).toEqual({
      valid: true,
      normalized: 'yoursite.com',
    });
    expect(normalizeProfileOrUrl('https://instagram.com/coachalex')).toEqual({
      valid: true,
      normalized: 'https://instagram.com/coachalex',
    });
    expect(normalizeProfileOrUrl('http://coaching.example.co.uk/apply')).toEqual({
      valid: true,
      normalized: 'http://coaching.example.co.uk/apply',
    });
  });

  it('rejects unsafe schemes, credentials, local/private hosts, and malformed handles', () => {
    expect(normalizeProfileOrUrl('javascript:alert(1)').valid).toBe(false);
    expect(normalizeProfileOrUrl('data:text/html,<script>alert(1)</script>').valid).toBe(false);
    expect(normalizeProfileOrUrl('file:///etc/passwd').valid).toBe(false);
    expect(normalizeProfileOrUrl('ftp://example.com').valid).toBe(false);
    expect(normalizeProfileOrUrl('https://user:pass@example.com').valid).toBe(false);
    expect(normalizeProfileOrUrl('http://localhost:3000').valid).toBe(false);
    expect(normalizeProfileOrUrl('http://127.0.0.1').valid).toBe(false);
    expect(normalizeProfileOrUrl('http://192.168.1.10').valid).toBe(false);
    expect(normalizeProfileOrUrl('http://10.0.0.1').valid).toBe(false);
    expect(normalizeProfileOrUrl('http://169.254.169.254/latest/meta-data').valid).toBe(false);
    expect(normalizeProfileOrUrl('http://[::1]/').valid).toBe(false);
    expect(normalizeProfileOrUrl('foo.local').valid).toBe(false);
    expect(normalizeProfileOrUrl('@').valid).toBe(false);
    expect(normalizeProfileOrUrl('@bad handle').valid).toBe(false);
    expect(normalizeProfileOrUrl('@bad..handle').valid).toBe(false);
    expect(normalizeProfileOrUrl('//example.com').valid).toBe(false);
    expect(normalizeProfileOrUrl('not a domain').valid).toBe(false);
  });
});

describe('allowlists and sanitisation', () => {
  it('filters stuck reason and campaign source to allowlists', () => {
    expect(sanitizeStuckReason('booking_calls')).toBe('booking_calls');
    expect(sanitizeStuckReason('arbitrary_value')).toBe('');
    expect(sanitizeCampaignSource('ig_dm')).toBe('ig_dm');
    expect(sanitizeCampaignSource('utm_arbitrary_injection')).toBe('');
  });

  it('validates submission keys strictly', () => {
    expect(sanitizeSubmissionKey('sub_1234567890abcdef')).toBe('sub_1234567890abcdef');
    expect(sanitizeSubmissionKey('short')).toBe('');
    expect(sanitizeSubmissionKey('bad key with spaces!!')).toBe('');
  });

  it('escapes HTML and strips CR/LF from email values', () => {
    expect(escapeHtml('<script>"x\'&')).toBe('&lt;script&gt;&quot;x&#39;&amp;');
    expect(sanitizeForEmail('Alex\r\nBcc: attacker@evil.test')).toBe(
      'Alex Bcc: attacker@evil.test',
    );
    expect(cleanSingleLine('  a\u0000b\nc  ')).toBe('a b c');
  });

  it('flags honeypot cleanly in validateReviewInput', () => {
    const res = validateReviewInput({
      first_name: 'Sam',
      email: 'sam@example.com',
      profile_or_url: '@samcoach',
      website: 'https://spam.example',
    });
    expect(res.ok).toBe(true);
    expect(res.honeypotTriggered).toBe(true);
  });
});
