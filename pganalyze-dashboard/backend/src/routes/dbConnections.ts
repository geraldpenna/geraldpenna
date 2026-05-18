import { Router } from 'express';
import db from '../db/store';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { evictPool, getPool, testConnection, DbConnection } from '../db/connPool';

const router = Router();

router.use(requireAuth);

router.get('/', (_req, res) => {
  const rows = db.prepare(
    'SELECT id, name, host, port, database, username, ssl, color, created_at, last_ok, last_error FROM db_connections ORDER BY name'
  ).all();
  res.json(rows);
});

router.post('/', requireAdmin, async (req, res) => {
  const { name, host, port = 5432, database, username, password, ssl = false, color = '#3b82f6' } =
    req.body as Partial<DbConnection & { ssl: boolean }>;

  if (!name || !host || !database || !username || !password) {
    res.status(400).json({ error: 'name, host, database, username, password required' });
    return;
  }
  try {
    const info = db.prepare(
      'INSERT INTO db_connections (name, host, port, database, username, password, ssl, color) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(name, host, port, database, username, password, ssl ? 1 : 0, color);

    const newId = info.lastInsertRowid as number;

    // Test it immediately
    try {
      await testConnection(newId);
      db.prepare("UPDATE db_connections SET last_ok = datetime('now'), last_error = NULL WHERE id = ?").run(newId);
    } catch (e) {
      const msg = (e as Error).message;
      db.prepare("UPDATE db_connections SET last_error = ? WHERE id = ?").run(msg, newId);
      evictPool(newId);
    }

    res.status(201).json({ id: newId, name, host, port, database, username, ssl, color });
  } catch {
    res.status(409).json({ error: 'Name already exists' });
  }
});

router.get('/:id/test', requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id);
  evictPool(id); // force new pool with fresh credentials
  try {
    await testConnection(id);
    db.prepare("UPDATE db_connections SET last_ok = datetime('now'), last_error = NULL WHERE id = ?").run(id);
    res.json({ ok: true });
  } catch (e) {
    const msg = (e as Error).message;
    db.prepare('UPDATE db_connections SET last_error = ? WHERE id = ?').run(msg, id);
    res.status(400).json({ ok: false, error: msg });
  }
});

router.put('/:id', requireAdmin, (req, res) => {
  const id = parseInt(req.params.id);
  const { name, host, port, database, username, password, ssl, color } =
    req.body as Partial<DbConnection & { ssl: boolean }>;

  const current = db.prepare('SELECT * FROM db_connections WHERE id = ?').get(id) as DbConnection | undefined;
  if (!current) { res.status(404).json({ error: 'Not found' }); return; }

  db.prepare(
    'UPDATE db_connections SET name=?, host=?, port=?, database=?, username=?, password=?, ssl=?, color=? WHERE id=?'
  ).run(
    name ?? current.name,
    host ?? current.host,
    port ?? current.port,
    database ?? current.database,
    username ?? current.username,
    password ?? current.password,
    ssl !== undefined ? (ssl ? 1 : 0) : current.ssl,
    color ?? current.color,
    id
  );
  evictPool(id);
  res.json({ success: true });
});

router.delete('/:id', requireAdmin, (req, res) => {
  const id = parseInt(req.params.id);
  evictPool(id);
  db.prepare('DELETE FROM db_connections WHERE id = ?').run(id);
  res.json({ success: true });
});

export default router;
