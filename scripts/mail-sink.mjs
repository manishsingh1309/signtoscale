/**
 * Development-only local mail sink.
 * Listens strictly on 127.0.0.1 (never exposed publicly) and records
 * owner alert payloads to `.local/mail-sink/messages.jsonl`.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number.parseInt(process.env.MAIL_SINK_PORT ?? '8799', 10);
const OUT_DIR = path.resolve('.local/mail-sink');
const OUT_FILE = path.join(OUT_DIR, 'messages.jsonl');
const shouldFail = process.env.MAIL_SINK_FAIL === 'true';

fs.mkdirSync(OUT_DIR, { recursive: true });

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/messages') {
    if (!fs.existsSync(OUT_FILE)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('[]');
      return;
    }
    const lines = fs
      .readFileSync(OUT_FILE, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(lines));
    return;
  }

  if (req.method === 'DELETE' && req.url === '/messages') {
    if (fs.existsSync(OUT_FILE)) fs.unlinkSync(OUT_FILE);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/send') {
    if (shouldFail) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'simulated_mail_failure' }));
      return;
    }
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString('utf8');
      if (body.length > 65536) req.destroy();
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body);
        const id = `sink_${crypto.randomUUID().slice(0, 12)}`;
        const entry = {
          id,
          receivedAt: new Date().toISOString(),
          idempotencyKey: req.headers['idempotency-key'] ?? '',
          subject: parsed.subject ?? '',
          to: parsed.to ?? [],
          from: parsed.from ?? '',
          text: parsed.text ?? '',
        };
        fs.appendFileSync(OUT_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'invalid_json' }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Local mail sink listening on http://127.0.0.1:${PORT}/send`);
});
