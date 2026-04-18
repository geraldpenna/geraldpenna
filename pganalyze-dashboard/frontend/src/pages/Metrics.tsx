import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useConnection } from '../hooks/useConnection';
import { api, MetricSnapshot } from '../api/client';
import { Layout } from '../components/Layout';
import { LoadingState } from '../components/LoadingState';
import { RefreshButton } from '../components/RefreshButton';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

type Window = '3' | '6' | '24' | '48' | '168';

function fmt(ts: string) {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function Metrics() {
  const { activeConn } = useConnection();
  const [window, setWindow] = useState<Window>('24');

  const history = useApi<MetricSnapshot[]>(
    () => activeConn ? api.metrics.history(activeConn.id, parseInt(window)) : Promise.resolve([]),
    [activeConn?.id, window]
  );

  const data = (history.data ?? []).map(s => ({
    ...s,
    time: fmt(s.captured_at),
  }));

  if (!activeConn) {
    return <Layout title="Metrics History"><p className="text-gray-500 text-sm">Select a database connection first.</p></Layout>;
  }

  return (
    <Layout
      title="Metrics History"
      subtitle={`${activeConn.name} — time-series snapshots`}
      actions={
        <div className="flex items-center gap-2">
          <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1">
            {(['3', '6', '24', '48', '168'] as Window[]).map(w => (
              <button
                key={w}
                onClick={() => setWindow(w)}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${window === w ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}
              >
                {w === '168' ? '7d' : `${w}h`}
              </button>
            ))}
          </div>
          <RefreshButton onClick={history.refresh} loading={history.loading} />
        </div>
      }
    >
      {history.loading && !history.data ? (
        <LoadingState loading />
      ) : history.error ? (
        <LoadingState error={history.error} />
      ) : data.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-gray-400 text-sm">No snapshots yet.</p>
          <p className="text-gray-600 text-xs mt-1">The collector runs every 5 minutes. Check back shortly.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Cache Hit */}
          <div className="card">
            <h3 className="text-sm font-semibold text-gray-300 mb-4">Cache Hit Ratio (%)</h3>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={data} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="time" tick={{ fill: '#6b7280', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis domain={[80, 100]} tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }} labelStyle={{ color: '#e5e7eb' }} />
                <Line type="monotone" dataKey="cache_hit_pct" stroke="#22c55e" dot={false} strokeWidth={2} name="Cache Hit %" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Connections */}
          <div className="card">
            <h3 className="text-sm font-semibold text-gray-300 mb-4">Connections</h3>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={data} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="time" tick={{ fill: '#6b7280', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }} labelStyle={{ color: '#e5e7eb' }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#9ca3af' }} />
                <Line type="monotone" dataKey="total_conns" stroke="#3b82f6" dot={false} strokeWidth={2} name="Total" />
                <Line type="monotone" dataKey="active_conns" stroke="#22c55e" dot={false} strokeWidth={2} name="Active" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Tuple throughput */}
          <div className="card">
            <h3 className="text-sm font-semibold text-gray-300 mb-4">Tuple Activity (cumulative)</h3>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={data} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="time" tick={{ fill: '#6b7280', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }} labelStyle={{ color: '#e5e7eb' }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#9ca3af' }} />
                <Line type="monotone" dataKey="tup_inserted" stroke="#22c55e" dot={false} strokeWidth={1.5} name="Inserted" />
                <Line type="monotone" dataKey="tup_updated" stroke="#3b82f6" dot={false} strokeWidth={1.5} name="Updated" />
                <Line type="monotone" dataKey="tup_deleted" stroke="#f87171" dot={false} strokeWidth={1.5} name="Deleted" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Transactions */}
          <div className="card">
            <h3 className="text-sm font-semibold text-gray-300 mb-4">Transactions (cumulative)</h3>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={data} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="time" tick={{ fill: '#6b7280', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }} labelStyle={{ color: '#e5e7eb' }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#9ca3af' }} />
                <Line type="monotone" dataKey="xact_commit" stroke="#22c55e" dot={false} strokeWidth={1.5} name="Commits" />
                <Line type="monotone" dataKey="xact_rollback" stroke="#f87171" dot={false} strokeWidth={1.5} name="Rollbacks" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* DB size */}
          <div className="card">
            <h3 className="text-sm font-semibold text-gray-300 mb-4">Database Size (bytes)</h3>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={data} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="time" tick={{ fill: '#6b7280', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} tickFormatter={v => `${(v / 1e9).toFixed(1)}G`} />
                <Tooltip
                  contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }}
                  formatter={(v: number) => [`${(v / 1e6).toFixed(1)} MB`, 'Size']}
                />
                <Line type="monotone" dataKey="db_size_bytes" stroke="#a78bfa" dot={false} strokeWidth={2} name="DB Size" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Layout>
  );
}
