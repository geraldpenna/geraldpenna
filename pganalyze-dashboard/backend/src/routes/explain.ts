import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { queryConn } from '../db/connPool';

const router = Router();
router.use(requireAuth);

// Run EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) on a user-supplied query
router.post('/:connId', async (req, res) => {
  const connId = parseInt(req.params.connId);
  const { sql, analyze = false } = req.body as { sql: string; analyze?: boolean };

  if (!sql || typeof sql !== 'string') {
    res.status(400).json({ error: 'sql required' });
    return;
  }

  // Safety: only allow SELECT / WITH ... SELECT
  const trimmed = sql.trim().toUpperCase();
  if (!/^(SELECT|WITH|EXPLAIN)/.test(trimmed)) {
    res.status(400).json({ error: 'Only SELECT / WITH queries are allowed for EXPLAIN' });
    return;
  }

  try {
    const explainSql = analyze
      ? `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`
      : `EXPLAIN (FORMAT JSON) ${sql}`;

    const rows = await queryConn<{ 'QUERY PLAN': unknown[] }>(connId, explainSql);
    const plan = rows[0]['QUERY PLAN'];
    res.json({ plan, analyzed: analyze });
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

export default router;
