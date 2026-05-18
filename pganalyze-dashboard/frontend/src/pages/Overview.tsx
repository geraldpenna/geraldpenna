import { useApi } from '../hooks/useApi';
import { useConnection } from '../hooks/useConnection';
import { api } from '../api/client';
import { Layout } from '../components/Layout';
import { MetricCard } from '../components/MetricCard';
import { LoadingState } from '../components/LoadingState';
import { RefreshButton } from '../components/RefreshButton';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell
} from 'recharts';

interface OverviewStats {
  dbStats: {
    datname: string;
    numbackends: number;
    xact_commit: string;
    xact_rollback: string;
    blks_read: string;
    blks_hit: string;
    tup_inserted: string;
    tup_updated: string;
    tup_deleted: string;
    deadlocks: string;
    temp_files: string;
    temp_bytes: string;
    stats_reset: string;
  };
  cacheHit: { cache_hit_ratio: string };
  dbSize: { db_size: string; db_size_bytes: string };
  connections: {
    active: string;
    idle: string;
    idle_in_transaction: string;
    waiting: string;
    total: string;
    longest_query_sec: string | null;
  };
  bgWriter: {
    checkpoints_timed: string;
    checkpoints_req: string;
    buffers_checkpoint: string;
    buffers_clean: string;
    buffers_backend: string;
  };
}

interface ServerInfo {
  version: { version: string; short_version: string };
  settings: Array<{ name: string; setting: string; unit: string | null; short_desc: string }>;
}

function cacheStatus(ratio: number): 'ok' | 'warn' | 'critical' {
  if (ratio >= 98) return 'ok';
  if (ratio >= 90) return 'warn';
  return 'critical';
}

function connStatus(pct: number): 'ok' | 'warn' | 'critical' {
  if (pct < 70) return 'ok';
  if (pct < 85) return 'warn';
  return 'critical';
}

export function Overview() {
  const { activeConn } = useConnection();
  const id = activeConn?.id;
  const stats = useApi<OverviewStats>(() => id ? api.db.overview.stats(id) as Promise<OverviewStats> : Promise.resolve(null as unknown as OverviewStats), [id]);
  const serverInfo = useApi<ServerInfo>(() => id ? api.db.overview.serverInfo(id) as Promise<ServerInfo> : Promise.resolve(null as unknown as ServerInfo), [id]);
  const replication = useApi<{ replication: unknown[]; isReplica: { is_replica: boolean } }>(() => id ? api.db.overview.replication(id) as Promise<{ replication: unknown[]; isReplica: { is_replica: boolean } }> : Promise.resolve({ replication: [], isReplica: { is_replica: false } }), [id]);

  const d = stats.data;
  const cacheRatio = d ? parseFloat(d.cacheHit.cache_hit_ratio) : 0;
  const connPct = d ? (parseInt(d.connections.total) / 100) : 0;

  const tupleTrend = d ? [
    { name: 'Inserted', value: parseInt(d.dbStats.tup_inserted) },
    { name: 'Updated', value: parseInt(d.dbStats.tup_updated) },
    { name: 'Deleted', value: parseInt(d.dbStats.tup_deleted) },
  ] : [];

  const TUPLE_COLORS = ['#22c55e', '#3b82f6', '#f87171'];

  if (!activeConn) {
    return (
      <Layout title="Overview">
        <div className="card text-center py-16">
          <p className="text-gray-400 text-sm">No database connected.</p>
          <p className="text-gray-600 text-xs mt-1">Add a connection in Settings and select it from the sidebar.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      title="Overview"
      subtitle={activeConn.name + (d?.dbStats.datname ? ` — ${d.dbStats.datname}` : '')}
      actions={<RefreshButton onClick={stats.refresh} loading={stats.loading} />}
    >
      {stats.loading && !d ? (
        <LoadingState loading />
      ) : stats.error ? (
        <LoadingState error={stats.error} />
      ) : d ? (
        <>
          {/* Key metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard
              label="Cache Hit Ratio"
              value={`${cacheRatio}%`}
              sub="Buffer cache efficiency"
              status={cacheStatus(cacheRatio)}
            />
            <MetricCard
              label="Database Size"
              value={d.dbSize.db_size}
              sub="Total on-disk size"
              status="neutral"
            />
            <MetricCard
              label="Active Connections"
              value={`${d.connections.active} / ${d.connections.total}`}
              sub={`${d.connections.waiting} waiting`}
              status={connStatus(connPct)}
            />
            <MetricCard
              label="Deadlocks"
              value={d.dbStats.deadlocks}
              sub="Since stats reset"
              status={parseInt(d.dbStats.deadlocks) > 0 ? 'critical' : 'ok'}
            />
            <MetricCard
              label="Commits"
              value={parseInt(d.dbStats.xact_commit).toLocaleString()}
              sub="Total transactions"
              status="neutral"
            />
            <MetricCard
              label="Rollbacks"
              value={parseInt(d.dbStats.xact_rollback).toLocaleString()}
              sub="Failed transactions"
              status={parseInt(d.dbStats.xact_rollback) > 100 ? 'warn' : 'ok'}
            />
            <MetricCard
              label="Temp Files"
              value={d.dbStats.temp_files}
              sub="Work mem spills to disk"
              status={parseInt(d.dbStats.temp_files) > 0 ? 'warn' : 'ok'}
            />
            <MetricCard
              label="Idle in Transaction"
              value={d.connections.idle_in_transaction}
              sub="Open transactions idle"
              status={parseInt(d.connections.idle_in_transaction) > 5 ? 'critical' : parseInt(d.connections.idle_in_transaction) > 0 ? 'warn' : 'ok'}
            />
          </div>

          {/* Tuple activity chart */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card">
              <h3 className="text-sm font-semibold text-gray-300 mb-4">Tuple Activity (cumulative)</h3>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={tupleTrend} margin={{ left: -10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }}
                    labelStyle={{ color: '#e5e7eb' }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {tupleTrend.map((_, i) => <Cell key={i} fill={TUPLE_COLORS[i]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Buffer writer stats */}
            <div className="card">
              <h3 className="text-sm font-semibold text-gray-300 mb-4">Background Writer</h3>
              <div className="space-y-3">
                {[
                  { label: 'Checkpoints (timed)', value: d.bgWriter.checkpoints_timed },
                  { label: 'Checkpoints (requested)', value: d.bgWriter.checkpoints_req, warn: parseInt(d.bgWriter.checkpoints_req) > parseInt(d.bgWriter.checkpoints_timed) * 0.1 },
                  { label: 'Buffers written (checkpoint)', value: parseInt(d.bgWriter.buffers_checkpoint).toLocaleString() },
                  { label: 'Buffers written (bgwriter)', value: parseInt(d.bgWriter.buffers_clean).toLocaleString() },
                  { label: 'Buffers written (backend)', value: parseInt(d.bgWriter.buffers_backend).toLocaleString(), warn: parseInt(d.bgWriter.buffers_backend) > 0 },
                ].map(row => (
                  <div key={row.label} className="flex items-center justify-between py-1 border-b border-gray-800/50 last:border-0">
                    <span className="text-sm text-gray-400">{row.label}</span>
                    <span className={`text-sm font-mono font-medium ${row.warn ? 'text-yellow-400' : 'text-gray-200'}`}>
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Replication */}
          {replication.data && (
            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <h3 className="text-sm font-semibold text-gray-300">Replication</h3>
                {replication.data.isReplica?.is_replica ? (
                  <span className="badge-blue">Replica</span>
                ) : (
                  <span className="badge-green">Primary</span>
                )}
              </div>
              {replication.data.replication.length === 0 ? (
                <p className="text-sm text-gray-500">No replication standbys connected.</p>
              ) : (
                <table className="table-base">
                  <thead><tr>
                    <th>Application</th><th>State</th><th>Sent LSN</th>
                    <th>Write Lag</th><th>Flush Lag</th><th>Replay Lag</th><th>Sync</th>
                  </tr></thead>
                  <tbody>
                    {(replication.data.replication as Record<string, string>[]).map((r, i) => (
                      <tr key={i}>
                        <td className="mono">{r.application_name}</td>
                        <td><span className="badge-green">{r.state}</span></td>
                        <td className="mono text-xs">{r.sent_lsn}</td>
                        <td className={r.write_lag ? 'text-yellow-400 mono text-xs' : 'text-gray-500'}>{r.write_lag || '—'}</td>
                        <td className={r.flush_lag ? 'text-yellow-400 mono text-xs' : 'text-gray-500'}>{r.flush_lag || '—'}</td>
                        <td className={r.replay_lag ? 'text-red-400 mono text-xs' : 'text-gray-500'}>{r.replay_lag || '—'}</td>
                        <td><span className={r.sync_state === 'sync' ? 'badge-green' : 'badge-gray'}>{r.sync_state}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Server settings */}
          {serverInfo.data && (
            <div className="card">
              <h3 className="text-sm font-semibold text-gray-300 mb-1">Server Configuration</h3>
              <p className="text-xs text-gray-500 mb-4 mono">{serverInfo.data.version.version}</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {serverInfo.data.settings.map(s => (
                  <div key={s.name} className="bg-gray-800/50 rounded-lg px-3 py-2">
                    <p className="text-xs text-gray-400 mono">{s.name}</p>
                    <p className="text-sm font-medium text-gray-100 mono mt-0.5">
                      {s.setting}{s.unit ? ` ${s.unit}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-gray-600">
            Stats reset: {d.dbStats.stats_reset ? new Date(d.dbStats.stats_reset).toLocaleString() : 'Never'}
          </p>
        </>
      ) : null}
    </Layout>
  );
}
