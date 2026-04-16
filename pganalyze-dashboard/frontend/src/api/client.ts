const BASE = '/api';

async function get<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(`${BASE}${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  }
  const res = await fetch(url.toString());
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

async function post<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: 'POST' });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  overview: {
    stats: () => get('/overview/stats'),
    serverInfo: () => get('/overview/server-info'),
    replication: () => get('/overview/replication'),
  },
  queries: {
    top: (sort?: string, limit?: number) =>
      get('/queries/top', {
        ...(sort ? { sort } : {}),
        ...(limit ? { limit: String(limit) } : {}),
      }),
    active: () => get('/queries/active'),
    locks: () => get('/queries/locks'),
    resetStats: () => post('/queries/reset-stats'),
  },
  indexes: {
    usage: () => get('/indexes/usage'),
    duplicates: () => get('/indexes/duplicates'),
    missing: () => get('/indexes/missing'),
    bloat: () => get('/indexes/bloat'),
  },
  tables: {
    stats: () => get('/tables/stats'),
    bloat: () => get('/tables/bloat'),
    io: () => get('/tables/io'),
    needsMaintenance: () => get('/tables/needs-maintenance'),
  },
  vacuum: {
    active: () => get('/vacuum/active'),
    candidates: () => get('/vacuum/candidates'),
    wraparound: () => get('/vacuum/wraparound'),
  },
  connections: {
    summary: () => get('/connections/summary'),
    idleInTransaction: () => get('/connections/idle-in-transaction'),
    capacity: () => get('/connections/capacity'),
  },
};
