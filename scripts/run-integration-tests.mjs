/**
 * End-to-end backend integration tests against real local Wrangler runtime + D1 + local mail sink.
 * Uses strictly dummy data. Never sends live email.
 *
 * Tests:
 * 1. Direct GET /review/submitted does NOT claim a request was received
 * 2. Valid JSON submission stores 1 row in D1 and delivers 1 owner alert to local mail sink
 * 3. Same submission_key retry returns duplicate=true (no second row, no second email)
 * 4. Invalid fields (missing name, bad email, bad link) return 422
 * 5. Cross-origin POST returns 403
 * 6. Oversized (>10KB) body returns 413
 * 7. Wrong Content-Type returns 415
 * 8. Honeypot fill returns ok without storing a lead
 * 9. Plain HTML form POST error returns 422 HTML preserving escaped entered values
 * 10. Plain HTML form POST success returns 303 -> /review/submitted with HttpOnly cookie
 * 11. Email sink failure after DB save STILL returns 201 and logs notification_state=failed
 * 12. Rate limiting returns 429 with Retry-After header after limit exceeded
 * 13. Non-existent /api/leads route returns 404 (no public list/export)
 */

import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WORKER_PORT = 8791;
const SINK_PORT = 8798;
const BASE_URL = `http://127.0.0.1:${WORKER_PORT}`;
const SINK_URL = `http://127.0.0.1:${SINK_PORT}`;

const tmpState = fs.mkdtempSync(path.join(os.tmpdir(), 'sts-integration-'));
let sinkFail = false;

import http from 'node:http';
const receivedAlerts = [];

const sinkServer = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/send') {
    let body = '';
    req.on('data', (c) => (body += c.toString('utf8')));
    req.on('end', () => {
      if (sinkFail) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'simulated_failure' }));
        return;
      }
      const parsed = JSON.parse(body);
      receivedAlerts.push({
        idempotencyKey: req.headers['idempotency-key'],
        ...parsed,
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: `sink_${receivedAlerts.length}` }));
    });
    return;
  }
  res.writeHead(404);
  res.end();
});

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function queryD1(sql) {
  const output = execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      'DB',
      '--local',
      '--persist-to',
      tmpState,
      '--json',
      '--command',
      sql,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const parsed = JSON.parse(output);
  return parsed[0]?.results ?? [];
}

function waitForAlerts(count, timeoutMs = 4000) {
  const start = Date.now();
  return new Promise((resolve) => {
    const check = () => {
      if (receivedAlerts.length >= count || Date.now() - start > timeoutMs) {
        resolve();
        return;
      }
      setTimeout(check, 100);
    };
    check();
  });
}

let wranglerProc = null;

try {
  // Apply migrations to fresh temporary D1 database
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', tmpState],
    { stdio: 'pipe', env: { ...process.env, CI: 'true' } },
  );

  await new Promise((resolve) => sinkServer.listen(SINK_PORT, '127.0.0.1', resolve));

  let wranglerLog = '';
  wranglerProc = spawn(
    'npx',
    [
      'wrangler',
      'dev',
      '--local',
      '--persist-to',
      tmpState,
      '--ip',
      '127.0.0.1',
      '--port',
      String(WORKER_PORT),
      '--var',
      `SITE_ORIGIN:${BASE_URL}`,
      '--var',
      'ALLOW_LOCAL_ORIGIN:true',
      '--var',
      'EMAIL_ENABLED:true',
      '--var',
      'EMAIL_PROVIDER:sink',
      '--var',
      `DEV_MAIL_SINK_URL:${SINK_URL}/send`,
      '--var',
      'EMAIL_FROM:noreply@signtoscale.local',
      '--var',
      'EMAIL_TO:owner@signtoscale.local',
      '--var',
      'RATE_LIMIT_MAX_ATTEMPTS:10',
      '--var',
      'RATE_LIMIT_WINDOW_SECONDS:600',
      '--var',
      'IP_HASH_SECRET:test-ip-hash-secret-at-least-32-characters',
      '--var',
      'SESSION_COOKIE_SECRET:test-cookie-secret-at-least-32-characters',
      '--var',
      'PUBLIC_CALENDAR_URL:https://cal.example.com/intro',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  wranglerProc.stdout?.on('data', (d) => (wranglerLog += d.toString()));
  wranglerProc.stderr?.on('data', (d) => (wranglerLog += d.toString()));

  try {
    await waitForServer(`${BASE_URL}/`);
  } catch (err) {
    console.error('Wrangler dev output:\n', wranglerLog);
    throw err;
  }

  // 1. Direct GET /review/submitted does not claim success
  {
    const res = await fetch(`${BASE_URL}/review/submitted`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(html, /No recent request found/);
    assert.doesNotMatch(html, /we've received your request/i);
    assert.match(res.headers.get('x-robots-tag') ?? '', /noindex/i);
    console.log('PASS 1: Direct /review/submitted does not claim success');
  }

  // 2. Public /api/leads does not exist
  {
    const res = await fetch(`${BASE_URL}/api/leads`);
    assert.equal(res.status, 404);
    console.log('PASS 2: /api/leads returns 404 (no public list endpoint)');
  }

  // 3. Cross-origin POST rejected
  {
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example',
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        first_name: 'Eve',
        email: 'eve@example.com',
        profile_or_url: '@evecoach',
      }),
    });
    assert.equal(res.status, 403);
    console.log('PASS 3: Cross-origin POST rejected with 403');
  }

  // 4. Unsupported Content-Type rejected
  {
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'text/plain',
        Accept: 'application/json',
      },
      body: 'hello',
    });
    assert.equal(res.status, 415);
    console.log('PASS 4: Unsupported Content-Type rejected with 415');
  }

  // 5. Oversized payload (>10KB) rejected
  {
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ first_name: 'A'.repeat(11000) }),
    });
    assert.equal(res.status, 413);
    console.log('PASS 5: Oversized payload rejected with 413');
  }

  // 6. Validation errors return 422 (missing name, bad email, bad link)
  {
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'CF-Connecting-IP': '203.0.113.10',
      },
      body: JSON.stringify({
        first_name: '',
        email: 'bad-email',
        profile_or_url: 'javascript:alert(1)',
      }),
    });
    assert.equal(res.status, 422);
    const body = await res.json();
    assert.ok(body.errors.firstName);
    assert.ok(body.errors.email);
    assert.ok(body.errors.profileOrUrl);
    console.log('PASS 6: Invalid fields return 422 with per-field errors');
  }

  // 7. Valid JSON submission saves 1 row and sends 1 sink alert
  const subKey = 'sub_integration_test_key_0001';
  {
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'CF-Connecting-IP': '203.0.113.11',
      },
      body: JSON.stringify({
        first_name: 'Alex',
        email: 'alex.dummy@example.com',
        profile_or_url: '@alexfitcoach',
        stuck_reason: 'booking_calls',
        campaign_source: 'ig_dm',
        submission_key: subKey,
      }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.duplicate, false);
    assert.equal(body.calendarUrl, 'https://cal.example.com/intro');

    await waitForAlerts(1);
    assert.equal(receivedAlerts.length, 1);
    assert.equal(receivedAlerts[0].subject, 'New funnel review request');

    const rows = queryD1('SELECT id, first_name, email, status, notification_state FROM leads;');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].first_name, 'Alex');
    assert.equal(rows[0].email, 'alex.dummy@example.com');
    assert.equal(rows[0].status, 'new');
    assert.equal(rows[0].notification_state, 'sent');
    console.log('PASS 7: Valid JSON submission persisted 1 row and sent 1 sink alert');
  }

  // 8. Retry with same submission_key is idempotent (no second row, no second email)
  {
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'CF-Connecting-IP': '203.0.113.11',
      },
      body: JSON.stringify({
        first_name: 'Alex',
        email: 'alex.dummy@example.com',
        profile_or_url: '@alexfitcoach',
        stuck_reason: 'booking_calls',
        submission_key: subKey,
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.duplicate, true);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(receivedAlerts.length, 1);
    console.log('PASS 8: Retry with same submission_key deduplicated cleanly');
  }

  // 9. Honeypot silently ignored (no DB row added)
  {
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'CF-Connecting-IP': '203.0.113.12',
      },
      body: JSON.stringify({
        first_name: 'Bot',
        email: 'bot@example.com',
        profile_or_url: 'spam.example.com',
        website: 'http://spam.example.com',
      }),
    });
    assert.equal(res.status, 200);
    const rows = queryD1("SELECT id FROM leads WHERE email='bot@example.com';");
    assert.equal(rows.length, 0);
    console.log('PASS 9: Honeypot blocked storage cleanly');
  }

  // 10. Plain HTML form POST error preserves escaped values
  {
    const form = new URLSearchParams({
      first_name: '<b>Taylor</b>',
      email: 'not-valid',
      profile_or_url: '@taylorcoach',
    });
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html',
        'CF-Connecting-IP': '203.0.113.13',
      },
      body: form.toString(),
    });
    assert.equal(res.status, 422);
    const html = await res.text();
    assert.match(html, /&lt;b&gt;Taylor&lt;\/b&gt;/);
    assert.doesNotMatch(html, /<b>Taylor<\/b>/);
    assert.match(html, /Enter a valid email address\./);
    console.log('PASS 10: No-JS error page returns 422 with escaped preserved values');
  }

  // 11. Plain HTML form POST success -> 303 redirect -> signed cookie renders confirmation
  {
    const form = new URLSearchParams({
      first_name: 'Jordan',
      email: 'jordan.dummy@example.com',
      profile_or_url: 'jordanfit.example.com',
      stuck_reason: 'selling_programme',
    });
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html',
        'CF-Connecting-IP': '203.0.113.14',
      },
      body: form.toString(),
    });
    assert.equal(res.status, 303);
    assert.equal(res.headers.get('location'), '/review/submitted');
    const setCookie = res.headers.get('set-cookie') ?? '';
    assert.match(setCookie, /sts_submitted=/);
    assert.match(setCookie, /HttpOnly/i);
    const cookiePair = setCookie.split(';')[0];

    const confirmRes = await fetch(`${BASE_URL}/review/submitted`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(confirmRes.status, 200);
    const confirmHtml = await confirmRes.text();
    assert.match(confirmHtml, /Thanks, we&#39;ve received your request\./);
    assert.match(confirmHtml, /Choose a time for your review/);
    console.log('PASS 11: No-JS POST redirects 303 with signed HttpOnly cookie to confirmation');
  }

  // 12. Email sink failure after save still succeeds and records failed state
  {
    sinkFail = true;
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'CF-Connecting-IP': '203.0.113.15',
      },
      body: JSON.stringify({
        first_name: 'Casey',
        email: 'casey.dummy@example.com',
        profile_or_url: '@caseycoaching',
      }),
    });
    assert.equal(res.status, 201);
    await new Promise((r) => setTimeout(r, 800));
    const rows = queryD1(
      "SELECT notification_state FROM leads WHERE email='casey.dummy@example.com';",
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].notification_state, 'failed');
    sinkFail = false;
    console.log('PASS 12: Email failure after save retains lead and marks notification failed');
  }

  // 13. Rate limit returns 429 with Retry-After
  {
    let got429 = false;
    let retryAfter = '';
    for (let i = 0; i < 12; i++) {
      const res = await fetch(`${BASE_URL}/api/review`, {
        method: 'POST',
        headers: {
          Origin: BASE_URL,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'CF-Connecting-IP': '203.0.113.99',
        },
        body: JSON.stringify({ first_name: '', email: 'bad', profile_or_url: 'bad' }),
      });
      if (res.status === 429) {
        got429 = true;
        retryAfter = res.headers.get('retry-after') ?? '';
        break;
      }
    }
    assert.equal(got429, true);
    assert.ok(Number(retryAfter) > 0);
    console.log(`PASS 13: Rate limit returned 429 with Retry-After: ${retryAfter}`);
  }

  // 14. Database failure returns 503 with retryable message (no internals leaked)
  {
    queryD1('DROP TABLE leads;');
    const res = await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: {
        Origin: BASE_URL,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'CF-Connecting-IP': '203.0.113.200',
      },
      body: JSON.stringify({
        first_name: 'Riley',
        email: 'riley.dummy@example.com',
        profile_or_url: '@rileycoach',
      }),
    });
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.code, 'storage_unavailable');
    assert.doesNotMatch(body.message, /sql|d1|table|leads/i);
    console.log('PASS 14: Database failure returns 503 cleanly without leaking internals');
  }

  console.log('\nAll 14 integration tests passed.');
} finally {
  if (wranglerProc) wranglerProc.kill('SIGTERM');
  sinkServer.close();
  fs.rmSync(tmpState, { recursive: true, force: true });
}
