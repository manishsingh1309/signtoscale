/**
 * Private owner CLI for managing SignToScale leads and notification retries
 * via authenticated Wrangler D1 access. Zero public dashboard or export routes.
 *
 * Usage:
 *   npm run leads:list [-- --remote]
 *   npm run leads:contacted -- <lead_id> [--remote]
 *   npm run leads:delete -- <lead_id> [--remote]
 *   npm run leads:purge [-- --days 365] [--remote]
 *   npm run leads:failures [-- --remote]
 *   npm run leads:retry -- <lead_id> [--remote]
 */

import { execFileSync } from 'node:child_process';

const LEAD_ID_PATTERN = /^lead_[a-f0-9]{32}$/;
const args = process.argv.slice(2);
const command = args[0] ?? '';
const isRemote = args.includes('--remote');
const dbFlags = isRemote
  ? ['--remote']
  : ['--local', '--persist-to', '.wrangler/state'];

function getFlagValue(flag, fallback) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && typeof args[idx + 1] === 'string') {
    return args[idx + 1];
  }
  return fallback;
}

function runD1(sql) {
  const output = execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'DB', ...dbFlags, '--json', '--command', sql],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const parsed = JSON.parse(output);
  if (Array.isArray(parsed) && parsed[0]?.results) {
    return parsed[0].results;
  }
  return [];
}

function assertLeadId(id) {
  if (!id || !LEAD_ID_PATTERN.test(id)) {
    console.error('Error: Provide a valid lead ID matching /^lead_[a-f0-9]{32}$/.');
    process.exit(1);
  }
}

function escapeSqlLiteral(val) {
  return String(val).replace(/'/g, "''");
}

switch (command) {
  case 'list': {
    const rows = runD1(
      `SELECT id, created_at, first_name, email, profile_or_url, stuck_reason,
              campaign_source, status, notification_state, notification_attempts
       FROM leads
       ORDER BY created_at DESC
       LIMIT 100;`,
    );
    if (rows.length === 0) {
      console.log('No leads found.');
      break;
    }
    console.table(rows);
    break;
  }

  case 'contacted': {
    const id = args[1];
    assertLeadId(id);
    const now = new Date().toISOString();
    runD1(
      `UPDATE leads
       SET status = 'contacted', last_contacted_at = '${escapeSqlLiteral(now)}'
       WHERE id = '${escapeSqlLiteral(id)}';`,
    );
    console.log(`Marked ${id} as contacted (${now}).`);
    break;
  }

  case 'delete': {
    const id = args[1];
    assertLeadId(id);
    runD1(`DELETE FROM leads WHERE id = '${escapeSqlLiteral(id)}';`);
    console.log(`Deleted ${id} (and any linked notification row).`);
    break;
  }

  case 'purge': {
    const rawDays = Number.parseInt(getFlagValue('--days', '365'), 10);
    if (!Number.isFinite(rawDays) || rawDays < 1 || rawDays > 3650) {
      console.error('Error: --days must be an integer between 1 and 3650.');
      process.exit(1);
    }
    const cutoff = new Date(Date.now() - rawDays * 86400 * 1000).toISOString();
    const preview = runD1(
      `SELECT COUNT(*) AS count FROM leads
       WHERE COALESCE(last_contacted_at, created_at) < '${escapeSqlLiteral(cutoff)}';`,
    );
    const count = Number(preview[0]?.count ?? 0);
    if (count === 0) {
      console.log(`No expired leads older than ${rawDays} days (before ${cutoff}).`);
      break;
    }
    if (!args.includes('--confirm')) {
      console.log(
        `Found ${count} lead(s) older than ${rawDays} days (before ${cutoff}). Re-run with --confirm to delete.`,
      );
      break;
    }
    runD1(
      `DELETE FROM leads
       WHERE COALESCE(last_contacted_at, created_at) < '${escapeSqlLiteral(cutoff)}';`,
    );
    console.log(`Purged ${count} expired lead(s) older than ${rawDays} days.`);
    break;
  }

  case 'failures': {
    const rows = runD1(
      `SELECT n.id AS notification_id, n.lead_id, n.state, n.attempts,
              n.last_error, n.updated_at, l.created_at
       FROM notifications n
       JOIN leads l ON l.id = n.lead_id
       WHERE n.state IN ('failed', 'pending')
       ORDER BY n.updated_at DESC
       LIMIT 100;`,
    );
    if (rows.length === 0) {
      console.log('No failed or pending notifications.');
      break;
    }
    console.table(rows);
    break;
  }

  case 'retry': {
    const id = args[1];
    assertLeadId(id);
    const rows = runD1(
      `SELECT l.id, l.created_at, l.first_name, l.email, l.profile_or_url,
              l.stuck_reason, l.campaign_source, n.id AS notification_id, n.idempotency_key
       FROM leads l
       JOIN notifications n ON n.lead_id = l.id
       WHERE l.id = '${escapeSqlLiteral(id)}'
       LIMIT 1;`,
    );
    const lead = rows[0];
    if (!lead) {
      console.error(`No lead found for ID ${id}.`);
      process.exit(1);
    }
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.EMAIL_FROM?.trim();
    const to = process.env.EMAIL_TO?.trim();
    const sinkUrl = process.env.DEV_MAIL_SINK_URL?.trim();
    if (!from || !to || (!apiKey && !sinkUrl)) {
      console.error(
        'Error: Set EMAIL_FROM, EMAIL_TO, and either RESEND_API_KEY (production) or DEV_MAIL_SINK_URL (local).',
      );
      process.exit(1);
    }
    const targetUrl = sinkUrl || 'https://api.resend.com/emails';
    const headers = {
      'Content-Type': 'application/json',
      'Idempotency-Key': `${lead.idempotency_key}-retry-${Date.now()}`,
    };
    if (!sinkUrl) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    const text = [
      'Retried owner alert for SignToScale funnel review request.',
      '',
      `Lead ID: ${lead.id}`,
      `Submitted (UTC): ${lead.created_at}`,
      `First name: ${lead.first_name}`,
      `Email: ${lead.email}`,
      `Instagram / Website: ${lead.profile_or_url}`,
      `Stuck on: ${lead.stuck_reason || 'Not specified'}`,
      `Source: ${lead.campaign_source || 'Direct / unspecified'}`,
    ].join('\n');
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ from, to: [to], subject: 'New funnel review request', text }),
    });
    const now = new Date().toISOString();
    if (!res.ok) {
      runD1(
        `UPDATE notifications SET state='failed', attempts=attempts+1, last_error='retry_http_${res.status}', updated_at='${now}' WHERE lead_id='${escapeSqlLiteral(id)}';
         UPDATE leads SET notification_state='failed', notification_attempts=notification_attempts+1 WHERE id='${escapeSqlLiteral(id)}';`,
      );
      console.error(`Retry failed with HTTP ${res.status}.`);
      process.exit(1);
    }
    const data = await res.json().catch(() => ({}));
    const providerId = typeof data.id === 'string' ? escapeSqlLiteral(data.id) : '';
    runD1(
      `UPDATE notifications SET state='sent', attempts=attempts+1, provider_message_id='${providerId}', last_error=NULL, updated_at='${now}', sent_at='${now}' WHERE lead_id='${escapeSqlLiteral(id)}';
       UPDATE leads SET notification_state='sent', notification_attempts=notification_attempts+1 WHERE id='${escapeSqlLiteral(id)}';`,
    );
    console.log(`Retry sent for ${id}.`);
    break;
  }

  default: {
    console.log(`SignToScale owner lead CLI
Commands:
  list [--remote]
  contacted <lead_id> [--remote]
  delete <lead_id> [--remote]
  purge [--days 365] [--confirm] [--remote]
  failures [--remote]
  retry <lead_id> [--remote]`);
    process.exit(command ? 1 : 0);
  }
}
