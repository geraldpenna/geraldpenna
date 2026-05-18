import { Router } from 'express';
import db from '../db/store';
import { requireAuth, requireAdmin } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

// Alert rules CRUD
router.get('/rules', (_req, res) => {
  res.json(db.prepare('SELECT * FROM alert_rules ORDER BY created_at DESC').all());
});

router.post('/rules', requireAdmin, (req, res) => {
  const { conn_id, name, metric, operator, threshold, severity = 'warning', notify_email, notify_webhook } =
    req.body as {
      conn_id?: number; name: string; metric: string;
      operator: '<' | '>' | '<=' | '>='; threshold: number;
      severity?: string; notify_email?: string; notify_webhook?: string;
    };

  if (!name || !metric || !operator || threshold === undefined) {
    res.status(400).json({ error: 'name, metric, operator, threshold required' });
    return;
  }

  const info = db.prepare(
    'INSERT INTO alert_rules (conn_id, name, metric, operator, threshold, severity, notify_email, notify_webhook) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(conn_id ?? null, name, metric, operator, threshold, severity, notify_email ?? null, notify_webhook ?? null);

  res.status(201).json({ id: info.lastInsertRowid });
});

router.put('/rules/:id', requireAdmin, (req, res) => {
  const { enabled, name, metric, operator, threshold, severity, notify_email, notify_webhook } = req.body as Record<string, unknown>;
  const id = parseInt(req.params.id);

  const existing = db.prepare('SELECT * FROM alert_rules WHERE id = ?').get(id);
  if (!existing) { res.status(404).json({ error: 'Not found' }); return; }

  db.prepare(`
    UPDATE alert_rules SET
      name = COALESCE(?, name),
      metric = COALESCE(?, metric),
      operator = COALESCE(?, operator),
      threshold = COALESCE(?, threshold),
      severity = COALESCE(?, severity),
      notify_email = COALESCE(?, notify_email),
      notify_webhook = COALESCE(?, notify_webhook),
      enabled = COALESCE(?, enabled)
    WHERE id = ?
  `).run(name, metric, operator, threshold, severity, notify_email, notify_webhook, enabled !== undefined ? (enabled ? 1 : 0) : null, id);

  res.json({ success: true });
});

router.delete('/rules/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM alert_rules WHERE id = ?').run(parseInt(req.params.id));
  res.json({ success: true });
});

// Alert events (history)
router.get('/events', (_req, res) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
  const events = db.prepare(`
    SELECT e.*, r.name AS rule_name, r.severity, r.metric
    FROM alert_events e
    JOIN alert_rules r ON r.id = e.rule_id
    ORDER BY e.fired_at DESC
    LIMIT ?
  `).all(limit);
  res.json(events);
});

// Open (unresolved) alerts count
router.get('/open', (_req, res) => {
  const open = db.prepare(`
    SELECT e.*, r.name AS rule_name, r.severity, r.metric
    FROM alert_events e
    JOIN alert_rules r ON r.id = e.rule_id
    WHERE e.resolved_at IS NULL
    ORDER BY e.fired_at DESC
  `).all();
  res.json(open);
});

export default router;
