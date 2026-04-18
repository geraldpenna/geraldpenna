import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useConnection } from '../hooks/useConnection';
import { api } from '../api/client';
import { Layout } from '../components/Layout';
import { LoadingState } from '../components/LoadingState';
import { RefreshButton } from '../components/RefreshButton';

interface TopQuery {
  queryid: string;
  query: string;
  calls: string;
  total_exec_time_ms: string;
  mean_exec_time_ms: string;
  max_exec_time_ms: string;
  rows: string;
  rows_per_call: string;
  cache_hit_pct: string;
  temp_blks_read: string;
  pct_total_time: string;
}

interface ActiveQuery {
  pid: number;
  usename: string;
  application_name: string;
  client_addr: string;
  state: string;
  wait_event_type: string | null;
  wait_event: string | null;
  duration_sec: string;
  query: string;
}

interface LockRow {
  blocked_pid: number;
  blocked_user: string;
  blocking_pid: number;
  blocking_user: string;
  blocked_duration_sec: string;
  blocked_query: string;
  blocking_query: string;
}

type SortKey = 'total_exec_time' | 'mean_exec_time' | 'calls' | 'rows';
type Tab = 'top' | 'active' | 'locks';

const sortOptions: { value: SortKey; label: string }[] = [
  { value: 'total_exec_time', label: 'Total Time' },
  { value: 'mean_exec_time', label: 'Avg Time' },
  { value: 'calls', label: 'Calls' },
  { value: 'rows', label: 'Rows' },
];

function truncateQuery(q: string, len = 120) {
  return q.length > len ? q.slice(0, len) + '…' : q;
}

function msColor(ms: number) {
  if (ms < 10) return 'text-green-400';
  if (ms < 100) return 'text-yellow-400';
  return 'text-red-400';
}

export function Queries() {
  const { activeConn } = useConnection();
  const id = activeConn?.id;
  const [tab, setTab] = useState<Tab>('top');
  const [sort, setSort] = useState<SortKey>('total_exec_time');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const topQueries = useApi<TopQuery[]>(() => id ? api.db.queries.top(id, sort) as Promise<TopQuery[]> : Promise.resolve([]), [id, sort]);
  const activeQueries = useApi<ActiveQuery[]>(() => id ? api.db.queries.active(id) as Promise<ActiveQuery[]> : Promise.resolve([]), [id]);
  const locks = useApi<LockRow[]>(() => id ? api.db.queries.locks(id) as Promise<LockRow[]> : Promise.resolve([]), [id]);

  const currentRefresh = tab === 'top' ? topQueries.refresh : tab === 'active' ? activeQueries.refresh : locks.refresh;
  const currentLoading = tab === 'top' ? topQueries.loading : tab === 'active' ? activeQueries.loading : locks.loading;

  return (
    <Layout
      title="Query Performance"
      subtitle="pg_stat_statements analysis"
      actions={
        <div className="flex items-center gap-2">
          {tab === 'top' && (
            <select
              value={sort}
              onChange={e => setSort(e.target.value as SortKey)}
              className="text-xs bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-gray-300 focus:outline-none focus:border-blue-600"
            >
              {sortOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          )}
          <RefreshButton onClick={currentRefresh} loading={currentLoading} />
        </div>
      }
    >
      {/* Tabs */}
      <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 w-fit">
        {(['top', 'active', 'locks'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg capitalize transition-colors ${
              tab === t ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {t === 'top' ? 'Top Queries' : t === 'active' ? `Active (${activeQueries.data?.length ?? '…'})` : `Locks (${locks.data?.length ?? '…'})`}
          </button>
        ))}
      </div>

      {/* Top Queries */}
      {tab === 'top' && (
        <div className="card overflow-x-auto">
          {topQueries.loading && !topQueries.data ? (
            <LoadingState loading rows={10} />
          ) : topQueries.error ? (
            <LoadingState error={topQueries.error} />
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>Query</th>
                <th>Calls</th>
                <th>Total ms</th>
                <th>Avg ms</th>
                <th>Max ms</th>
                <th>Rows/call</th>
                <th>Cache hit</th>
                <th>% of total</th>
              </tr></thead>
              <tbody>
                {(topQueries.data ?? []).map(q => (
                  <>
                    <tr
                      key={q.queryid}
                      className="cursor-pointer"
                      onClick={() => setExpandedId(expandedId === q.queryid ? null : q.queryid)}
                    >
                      <td className="max-w-xs">
                        <span className="mono text-xs text-gray-300">{truncateQuery(q.query)}</span>
                      </td>
                      <td className="mono text-xs">{parseInt(q.calls).toLocaleString()}</td>
                      <td className={`mono text-xs font-medium ${msColor(parseFloat(q.total_exec_time_ms))}`}>
                        {parseFloat(q.total_exec_time_ms).toLocaleString()}
                      </td>
                      <td className={`mono text-xs font-medium ${msColor(parseFloat(q.mean_exec_time_ms))}`}>
                        {q.mean_exec_time_ms}
                      </td>
                      <td className={`mono text-xs ${msColor(parseFloat(q.max_exec_time_ms))}`}>
                        {q.max_exec_time_ms}
                      </td>
                      <td className="mono text-xs">{q.rows_per_call}</td>
                      <td>
                        <span className={`mono text-xs ${parseFloat(q.cache_hit_pct) >= 98 ? 'text-green-400' : parseFloat(q.cache_hit_pct) >= 90 ? 'text-yellow-400' : 'text-red-400'}`}>
                          {q.cache_hit_pct}%
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(parseFloat(q.pct_total_time), 100)}%` }} />
                          </div>
                          <span className="mono text-xs text-gray-400">{q.pct_total_time}%</span>
                        </div>
                      </td>
                    </tr>
                    {expandedId === q.queryid && (
                      <tr key={`${q.queryid}-expand`}>
                        <td colSpan={8} className="bg-gray-950 px-4 py-3">
                          <pre className="mono text-xs text-green-300 whitespace-pre-wrap break-all">{q.query}</pre>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Active queries */}
      {tab === 'active' && (
        <div className="card overflow-x-auto">
          {activeQueries.loading && !activeQueries.data ? (
            <LoadingState loading rows={5} />
          ) : activeQueries.error ? (
            <LoadingState error={activeQueries.error} />
          ) : activeQueries.data?.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">No active queries.</p>
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>PID</th><th>User</th><th>App</th><th>State</th>
                <th>Duration</th><th>Wait</th><th>Query</th>
              </tr></thead>
              <tbody>
                {(activeQueries.data ?? []).map(q => (
                  <tr key={q.pid}>
                    <td className="mono text-xs">{q.pid}</td>
                    <td className="mono text-xs">{q.usename}</td>
                    <td className="mono text-xs text-gray-500">{q.application_name || '—'}</td>
                    <td><span className={q.state === 'active' ? 'badge-green' : 'badge-yellow'}>{q.state}</span></td>
                    <td className={`mono text-xs font-medium ${parseFloat(q.duration_sec) > 30 ? 'text-red-400' : parseFloat(q.duration_sec) > 5 ? 'text-yellow-400' : 'text-gray-300'}`}>
                      {q.duration_sec}s
                    </td>
                    <td>{q.wait_event ? <span className="badge-yellow text-xs">{q.wait_event_type}/{q.wait_event}</span> : <span className="text-gray-600">—</span>}</td>
                    <td className="mono text-xs max-w-xs truncate">{truncateQuery(q.query, 80)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Locks */}
      {tab === 'locks' && (
        <div className="card overflow-x-auto">
          {locks.loading && !locks.data ? (
            <LoadingState loading rows={3} />
          ) : locks.error ? (
            <LoadingState error={locks.error} />
          ) : locks.data?.length === 0 ? (
            <p className="text-sm text-green-400 py-8 text-center">No lock contention detected.</p>
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>Blocked PID</th><th>Blocked User</th>
                <th>Blocking PID</th><th>Blocking User</th>
                <th>Blocked For</th><th>Blocked Query</th><th>Blocking Query</th>
              </tr></thead>
              <tbody>
                {(locks.data ?? []).map((l, i) => (
                  <tr key={i}>
                    <td className="mono text-red-400">{l.blocked_pid}</td>
                    <td className="mono text-xs">{l.blocked_user}</td>
                    <td className="mono text-yellow-400">{l.blocking_pid}</td>
                    <td className="mono text-xs">{l.blocking_user}</td>
                    <td className="mono text-xs text-red-400">{l.blocked_duration_sec}s</td>
                    <td className="mono text-xs max-w-xs truncate">{truncateQuery(l.blocked_query, 60)}</td>
                    <td className="mono text-xs max-w-xs truncate">{truncateQuery(l.blocking_query, 60)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Layout>
  );
}
