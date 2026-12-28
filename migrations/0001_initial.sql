-- SignToScale D1 schema
-- Stores review requests, notification delivery records, and hashed rate-limit counters.
-- Never stores raw IP addresses or raw referrers.

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY NOT NULL,
  submission_key TEXT NOT NULL UNIQUE,
  content_fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL,
  first_name TEXT NOT NULL,
  email TEXT NOT NULL,
  profile_or_url TEXT NOT NULL,
  stuck_reason TEXT NOT NULL DEFAULT '',
  campaign_source TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'archived')),
  notification_state TEXT NOT NULL DEFAULT 'disabled' CHECK (notification_state IN ('disabled', 'pending', 'sent', 'failed')),
  notification_attempts INTEGER NOT NULL DEFAULT 0,
  last_contacted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_fingerprint_time ON leads (content_fingerprint, created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY NOT NULL,
  lead_id TEXT NOT NULL UNIQUE REFERENCES leads (id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'email',
  idempotency_key TEXT NOT NULL UNIQUE,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('disabled', 'pending', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  provider_message_id TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sent_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_notifications_state ON notifications (state, updated_at ASC);

CREATE TABLE IF NOT EXISTS rate_limits (
  key_hash TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_expires_at ON rate_limits (expires_at);
