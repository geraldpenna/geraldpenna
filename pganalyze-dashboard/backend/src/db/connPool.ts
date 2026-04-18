import { Pool } from 'pg';
import db from './store';

// Per-connection-id pool cache
const pools = new Map<number, Pool>();

export interface DbConnection {
  id: number;
  name: string;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: number;
  color: string;
}

export function getPool(connId: number): Pool {
  if (pools.has(connId)) return pools.get(connId)!;

  const row = db.prepare('SELECT * FROM db_connections WHERE id = ?').get(connId) as DbConnection | undefined;
  if (!row) throw new Error(`Connection ${connId} not found`);

  const pool = new Pool({
    host: row.host,
    port: row.port,
    database: row.database,
    user: row.username,
    password: row.password,
    ssl: row.ssl ? { rejectUnauthorized: false } : false,
    max: 5,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 5000,
  });

  pools.set(connId, pool);
  return pool;
}

export function evictPool(connId: number) {
  const pool = pools.get(connId);
  if (pool) { pool.end().catch(() => null); pools.delete(connId); }
}

export async function queryConn<T>(connId: number, sql: string, params?: unknown[]): Promise<T[]> {
  const pool = getPool(connId);
  const client = await pool.connect();
  try {
    const result = await client.query(sql, params);
    return result.rows as T[];
  } finally {
    client.release();
  }
}

export async function testConnection(connId: number): Promise<void> {
  const pool = getPool(connId);
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
  } finally {
    client.release();
  }
}
