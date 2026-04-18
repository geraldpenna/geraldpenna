import db from './db/store';
import nodemailer from 'nodemailer';

interface AlertRule {
  id: number;
  conn_id: number | null;
  name: string;
  metric: string;
  operator: '<' | '>' | '<=' | '>=';
  threshold: number;
  severity: 'warning' | 'critical';
  notify_email: string | null;
  notify_webhook: string | null;
  enabled: number;
}

interface Snapshot {
  cache_hit_pct: number;
  active_conns: number;
  total_conns: number;
  db_size_bytes: number;
  deadlocks: number;
  temp_files: number;
  xact_rollback: number;
  checkpoints_req: number;
}

function evaluate(value: number, op: string, threshold: number): boolean {
  switch (op) {
    case '>': return value > threshold;
    case '<': return value < threshold;
    case '>=': return value >= threshold;
    case '<=': return value <= threshold;
    default: return false;
  }
}

async function sendWebhook(url: string, body: object): Promise<void> {
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  const smtpUrl = process.env.SMTP_URL;
  if (!smtpUrl) return;
  const transporter = nodemailer.createTransport(smtpUrl);
  await transporter.sendMail({
    from: process.env.SMTP_FROM || 'pganalyze@localhost',
    to,
    subject,
    text,
  });
}

export async function checkAlerts(connId: number, snapshot: Snapshot): Promise<void> {
  const rules = db.prepare(
    'SELECT * FROM alert_rules WHERE enabled = 1 AND (conn_id IS NULL OR conn_id = ?)'
  ).all(connId) as AlertRule[];

  for (const rule of rules) {
    const value = (snapshot as unknown as Record<string, number>)[rule.metric];
    if (value === undefined) continue;

    const fires = evaluate(value, rule.operator, rule.threshold);

    // Check if already open
    const open = db.prepare(
      'SELECT id FROM alert_events WHERE rule_id = ? AND resolved_at IS NULL'
    ).get(rule.id) as { id: number } | undefined;

    if (fires && !open) {
      const message = `[${rule.severity.toUpperCase()}] ${rule.name}: ${rule.metric} = ${value} ${rule.operator} ${rule.threshold}`;
      const eventId = (db.prepare(
        'INSERT INTO alert_events (rule_id, conn_id, value, message) VALUES (?, ?, ?, ?)'
      ).run(rule.id, connId, value, message)).lastInsertRowid as number;

      if (rule.notify_webhook) {
        sendWebhook(rule.notify_webhook, { rule: rule.name, metric: rule.metric, value, threshold: rule.threshold, severity: rule.severity, conn_id: connId }).catch(() => null);
      }
      if (rule.notify_email) {
        sendEmail(rule.notify_email, `PG Analyzer Alert: ${rule.name}`, message).catch(() => null);
      }

      console.log(`[alert] FIRED rule=${rule.id} event=${eventId} — ${message}`);
    } else if (!fires && open) {
      db.prepare("UPDATE alert_events SET resolved_at = datetime('now') WHERE id = ?").run(open.id);
      console.log(`[alert] RESOLVED rule=${rule.id} — ${rule.name}`);
    }
  }
}
