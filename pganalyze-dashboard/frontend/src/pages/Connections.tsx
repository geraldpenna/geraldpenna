import { useApi } from '../hooks/useApi';
import { useConnection } from '../hooks/useConnection';
import { api } from '../api/client';
import { Layout } from '../components/Layout';
import { LoadingState } from '../components/LoadingState';
import { RefreshButton } from '../components/RefreshButton';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface ConnectionSummary {
  byState: Array<{ state: string; count: string }>;
  byUser: Array<{ usename: string; count: string; active: string }>;
  byApp: Array<{ application_name: string; count: string; active: string }>;
  waitEvents: Array<{ wait_event_type: string; wait_event: string; count: string }>;
}

interface Capacity {
  max_connections: number;
  reserved: number;
  current_connections: string;
  active_connections: string;
  pct_used: string;
}

interface IdleInTransaction {
  pid: number;
  usename: string;
  application_name: string;
  client_addr: string;
  state: string;
  idle_sec: string;
  xact_sec: string;
  last_query: string;
}

const STATE_COLORS: Record<string, string> = {
  active: '#22c55e',
  idle: '#3b82f6',
  'idle in transaction': '#f59e0b',
  'idle in transaction (aborted)': '#ef4444',
};

export function Connections() {
  const { activeConn } = useConnection();
  const id = activeConn?.id;
  const summary = useApi<ConnectionSummary>(() => id ? api.db.connections.summary(id) as Promise<ConnectionSummary> : Promise.resolve({ byState: [], byUser: [], byApp: [], waitEvents: [] }), [id]);
  const capacity = useApi<Capacity>(() => id ? api.db.connections.capacity(id) as Promise<Capacity> : Promise.resolve(null as unknown as Capacity), [id]);
  const idleInTxn = useApi<IdleInTransaction[]>(() => id ? api.db.connections.idleInTransaction(id) as Promise<IdleInTransaction[]> : Promise.resolve([]), [id]);

  const pieData = (summary.data?.byState ?? []).map(s => ({
    name: s.state ?? 'unknown',
    value: parseInt(s.count),
    fill: STATE_COLORS[s.state ?? ''] ?? '#6b7280',
  }));

  const pctUsed = capacity.data ? parseFloat(capacity.data.pct_used) : 0;

  return (
    <Layout
      title="Connections"
      subtitle="pg_stat_activity — connection pool health"
      actions={<RefreshButton onClick={summary.refresh} loading={summary.loading} />}
    >
      {/* Capacity banner */}
      {capacity.data && (
        <div className="card">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-gray-300">Connection Capacity</h3>
            <span className={`text-sm font-bold mono ${pctUsed >= 85 ? 'text-red-400' : pctUsed >= 70 ? 'text-yellow-400' : 'text-green-400'}`}>
              {capacity.data.current_connections} / {capacity.data.max_connections} ({pctUsed}%)
            </span>
          </div>
          <div className="w-full h-3 bg-gray-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${pctUsed >= 85 ? 'bg-red-500' : pctUsed >= 70 ? 'bg-yellow-500' : 'bg-green-500'}`}
              style={{ width: `${Math.min(pctUsed, 100)}%` }}
            />
          </div>
          <div className="flex gap-6 mt-3 text-xs text-gray-500">
            <span>Max: <span className="text-gray-300 font-medium">{capacity.data.max_connections}</span></span>
            <span>Reserved: <span className="text-gray-300 font-medium">{capacity.data.reserved}</span></span>
            <span>Active: <span className="text-green-400 font-medium">{capacity.data.active_connections}</span></span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* State pie */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Connections by State</h3>
          {summary.loading && !summary.data ? <LoadingState loading rows={3} /> : summary.error ? <LoadingState error={summary.error} /> : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#9ca3af' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Wait events */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Wait Events</h3>
          {summary.loading && !summary.data ? <LoadingState loading rows={4} /> : summary.data?.waitEvents.length === 0 ? (
            <p className="text-sm text-green-400 py-6 text-center">No wait events.</p>
          ) : (
            <table className="table-base">
              <thead><tr><th>Type</th><th>Event</th><th>Count</th></tr></thead>
              <tbody>
                {(summary.data?.waitEvents ?? []).map((w, i) => (
                  <tr key={i}>
                    <td><span className="badge-gray">{w.wait_event_type}</span></td>
                    <td className="mono text-xs">{w.wait_event}</td>
                    <td className="mono text-xs font-medium text-yellow-400">{w.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* By user */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Connections by User</h3>
          <table className="table-base">
            <thead><tr><th>User</th><th>Total</th><th>Active</th></tr></thead>
            <tbody>
              {(summary.data?.byUser ?? []).map((u, i) => (
                <tr key={i}>
                  <td className="mono text-xs">{u.usename || <span className="text-gray-600">unknown</span>}</td>
                  <td className="mono text-xs">{u.count}</td>
                  <td className="mono text-xs text-green-400">{u.active}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Connections by Application</h3>
          <table className="table-base">
            <thead><tr><th>Application</th><th>Total</th><th>Active</th></tr></thead>
            <tbody>
              {(summary.data?.byApp ?? []).map((a, i) => (
                <tr key={i}>
                  <td className="mono text-xs">{a.application_name || <span className="text-gray-600">unknown</span>}</td>
                  <td className="mono text-xs">{a.count}</td>
                  <td className="mono text-xs text-green-400">{a.active}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Idle in transaction */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <h3 className="text-sm font-semibold text-gray-300">Idle in Transaction</h3>
          {(idleInTxn.data?.length ?? 0) > 0 && (
            <span className="badge-red">{idleInTxn.data!.length} sessions</span>
          )}
        </div>
        {idleInTxn.loading && !idleInTxn.data ? <LoadingState loading rows={2} /> :
          idleInTxn.data?.length === 0 ? (
            <p className="text-sm text-green-400 py-4 text-center">No idle-in-transaction sessions.</p>
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>PID</th><th>User</th><th>App</th><th>State</th>
                <th>Idle (s)</th><th>Xact Age (s)</th><th>Last Query</th>
              </tr></thead>
              <tbody>
                {(idleInTxn.data ?? []).map((r, i) => (
                  <tr key={i}>
                    <td className="mono text-xs">{r.pid}</td>
                    <td className="mono text-xs">{r.usename}</td>
                    <td className="mono text-xs text-gray-500">{r.application_name || '—'}</td>
                    <td><span className="badge-yellow">{r.state}</span></td>
                    <td className={`mono text-xs font-medium ${parseFloat(r.idle_sec) > 300 ? 'text-red-400' : 'text-yellow-400'}`}>{r.idle_sec}</td>
                    <td className="mono text-xs">{r.xact_sec}</td>
                    <td className="mono text-xs text-gray-400 max-w-xs truncate">{r.last_query?.slice(0, 80) ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
      </div>
    </Layout>
  );
}
