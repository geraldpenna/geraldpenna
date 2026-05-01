const BASE = '/api';

function getToken(): string | null {
  return localStorage.getItem('token');
}

async function request<T>(method: string, path: string, body?: unknown, params?: Record<string, string>): Promise<T> {
  const url = new URL(`${BASE}${path}`, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    localStorage.removeItem('token');
    window.location.href = '/login';
    throw new Error('Session expired');
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

const get = <T>(path: string, params?: Record<string, string>) => request<T>('GET', path, undefined, params);
const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body);
const put = <T>(path: string, body?: unknown) => request<T>('PUT', path, body);
const del = <T>(path: string) => request<T>('DELETE', path);

export const api = {
  auth: {
    login: (email: string, password: string) => post<{ token: string; user: { id: number; email: string; role: string } }>('/auth/login', { email, password }),
    me: () => get<{ user: { userId: number; email: string; role: string } }>('/auth/me'),
    changePassword: (currentPassword: string, newPassword: string) => put('/auth/password', { currentPassword, newPassword }),
    listUsers: () => get<{ id: number; email: string; role: string; created_at: string }[]>('/auth/users'),
    createUser: (email: string, password: string, role: string) => post('/auth/users', { email, password, role }),
  },
  dbConnections: {
    list: () => get<DbConnectionRow[]>('/db-connections'),
    create: (data: NewConnection) => post('/db-connections', data),
    update: (id: number, data: Partial<NewConnection>) => put(`/db-connections/${id}`, data),
    delete: (id: number) => del(`/db-connections/${id}`),
    test: (id: number) => get<{ ok: boolean; error?: string }>(`/db-connections/${id}/test`),
  },
  metrics: {
    history: (connId: number, hours?: number) =>
      get<MetricSnapshot[]>(`/metrics/${connId}/history`, hours ? { hours: String(hours) } : undefined),
    latest: () => get<MetricSnapshot[]>('/metrics/latest'),
  },
  alerts: {
    listRules: () => get<AlertRule[]>('/alerts/rules'),
    createRule: (rule: NewAlertRule) => post('/alerts/rules', rule),
    updateRule: (id: number, data: Partial<AlertRule>) => put(`/alerts/rules/${id}`, data),
    deleteRule: (id: number) => del(`/alerts/rules/${id}`),
    openAlerts: () => get<AlertEvent[]>('/alerts/open'),
    events: (limit?: number) => get<AlertEvent[]>('/alerts/events', limit ? { limit: String(limit) } : undefined),
  },
  db: {
    overview: {
      stats: (connId: number) => get(`/db/${connId}/overview/stats`),
      serverInfo: (connId: number) => get(`/db/${connId}/overview/server-info`),
      replication: (connId: number) => get(`/db/${connId}/overview/replication`),
    },
    queries: {
      top: (connId: number, sort?: string, limit?: number) =>
        get(`/db/${connId}/queries/top`, { ...(sort ? { sort } : {}), ...(limit ? { limit: String(limit) } : {}) }),
      active: (connId: number) => get(`/db/${connId}/queries/active`),
      locks: (connId: number) => get(`/db/${connId}/queries/locks`),
      resetStats: (connId: number) => post(`/db/${connId}/queries/reset-stats`),
    },
    indexes: {
      usage: (connId: number) => get(`/db/${connId}/indexes/usage`),
      duplicates: (connId: number) => get(`/db/${connId}/indexes/duplicates`),
      missing: (connId: number) => get(`/db/${connId}/indexes/missing`),
      bloat: (connId: number) => get(`/db/${connId}/indexes/bloat`),
    },
    tables: {
      stats: (connId: number) => get(`/db/${connId}/tables/stats`),
      bloat: (connId: number) => get(`/db/${connId}/tables/bloat`),
      io: (connId: number) => get(`/db/${connId}/tables/io`),
      needsMaintenance: (connId: number) => get(`/db/${connId}/tables/needs-maintenance`),
    },
    vacuum: {
      active: (connId: number) => get(`/db/${connId}/vacuum/active`),
      candidates: (connId: number) => get(`/db/${connId}/vacuum/candidates`),
      wraparound: (connId: number) => get(`/db/${connId}/vacuum/wraparound`),
    },
    connections: {
      summary: (connId: number) => get(`/db/${connId}/connections/summary`),
      idleInTransaction: (connId: number) => get(`/db/${connId}/connections/idle-in-transaction`),
      capacity: (connId: number) => get(`/db/${connId}/connections/capacity`),
    },
    explain: (connId: number, sql: string, analyze = false) =>
      post(`/db/${connId}/explain`, { sql, analyze }),
    indexAdvisor: {
      candidates: (connId: number) => get(`/db/${connId}/index-advisor/candidates`),
      queryCorrelation: (connId: number) => get(`/db/${connId}/index-advisor/query-correlation`),
      hypopgTest: (connId: number, indexDef: string, testQuery: string) =>
        post(`/db/${connId}/index-advisor/hypopg/test`, { indexDef, testQuery }),
      tableDetail: (connId: number, schema: string, table: string) =>
        get(`/db/${connId}/index-advisor/table/${schema}/${table}`),
    },
  },
};

export interface DbConnectionRow {
  id: number;
  name: string;
  host: string;
  port: number;
  database: string;
  username: string;
  ssl: number;
  color: string;
  created_at: string;
  last_ok: string | null;
  last_error: string | null;
}

export interface NewConnection {
  name: string;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: boolean;
  color: string;
}

export interface MetricSnapshot {
  id: number;
  conn_id: number;
  conn_name?: string;
  color?: string;
  captured_at: string;
  cache_hit_pct: number;
  active_conns: number;
  total_conns: number;
  db_size_bytes: number;
  tup_inserted: number;
  tup_updated: number;
  tup_deleted: number;
  xact_commit: number;
  xact_rollback: number;
  deadlocks: number;
  temp_files: number;
  checkpoints_req: number;
}

export interface AlertRule {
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
  created_at: string;
}

export interface NewAlertRule {
  conn_id?: number;
  name: string;
  metric: string;
  operator: '<' | '>' | '<=' | '>=';
  threshold: number;
  severity?: 'warning' | 'critical';
  notify_email?: string;
  notify_webhook?: string;
}

export interface AlertEvent {
  id: number;
  rule_id: number;
  rule_name: string;
  conn_id: number;
  severity: 'warning' | 'critical';
  metric: string;
  fired_at: string;
  resolved_at: string | null;
  value: number;
  message: string;
}
