import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useConnection } from '../hooks/useConnection';
import { api } from '../api/client';
import { Layout } from '../components/Layout';
import { LoadingState } from '../components/LoadingState';
import { RefreshButton } from '../components/RefreshButton';

type Tab = 'stats' | 'io' | 'bloat' | 'maintenance';

interface TableStat {
  schemaname: string;
  table_name: string;
  seq_scan: string;
  idx_scan: string;
  n_live_tup: string;
  n_dead_tup: string;
  dead_tup_pct: string | null;
  last_vacuum: string | null;
  last_autovacuum: string | null;
  last_analyze: string | null;
  last_autoanalyze: string | null;
  vacuum_count: string;
  autovacuum_count: string;
  total_size: string;
  table_size: string;
  indexes_size: string;
}

interface IoStat {
  schemaname: string;
  table_name: string;
  heap_blks_read: string;
  heap_blks_hit: string;
  heap_cache_hit_pct: string | null;
  idx_blks_read: string;
  idx_blks_hit: string;
  idx_cache_hit_pct: string | null;
}

function formatDate(d: string | null) {
  if (!d) return <span className="text-gray-600">Never</span>;
  return <span className="mono text-xs">{new Date(d).toLocaleDateString()}</span>;
}

export function Tables() {
  const { activeConn } = useConnection();
  const id = activeConn?.id;
  const [tab, setTab] = useState<Tab>('stats');

  const stats = useApi<TableStat[]>(() => id ? api.db.tables.stats(id) as Promise<TableStat[]> : Promise.resolve([]), [id]);
  const io = useApi<IoStat[]>(() => id ? api.db.tables.io(id) as Promise<IoStat[]> : Promise.resolve([]), [id]);
  const bloat = useApi<TableStat[]>(() => id ? api.db.tables.bloat(id) as Promise<TableStat[]> : Promise.resolve([]), [id]);
  const maintenance = useApi<TableStat[]>(() => id ? api.db.tables.needsMaintenance(id) as Promise<TableStat[]> : Promise.resolve([]), [id]);

  const current = { stats, io, bloat, maintenance }[tab];

  return (
    <Layout
      title="Table Statistics"
      subtitle="Size, activity, and I/O"
      actions={<RefreshButton onClick={current.refresh} loading={current.loading} />}
    >
      <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 w-fit">
        {([
          { key: 'stats', label: 'Stats' },
          { key: 'io', label: 'I/O' },
          { key: 'bloat', label: 'Bloat' },
          { key: 'maintenance', label: `Needs Maintenance ${maintenance.data?.length ? `(${maintenance.data.length})` : ''}` },
        ] as { key: Tab; label: string }[]).map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors ${
              tab === t.key ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stats' && (
        <div className="card overflow-x-auto">
          {stats.loading && !stats.data ? <LoadingState loading /> : stats.error ? <LoadingState error={stats.error} /> : (
            <table className="table-base">
              <thead><tr>
                <th>Schema</th><th>Table</th><th>Live Rows</th>
                <th>Dead Rows</th><th>Dead %</th>
                <th>Seq Scans</th><th>Idx Scans</th>
                <th>Last Vacuum</th><th>Last Analyze</th>
                <th>Total Size</th>
              </tr></thead>
              <tbody>
                {(stats.data ?? []).map((r, i) => (
                  <tr key={i}>
                    <td className="mono text-xs text-gray-500">{r.schemaname}</td>
                    <td className="mono text-xs font-medium">{r.table_name}</td>
                    <td className="mono text-xs">{parseInt(r.n_live_tup).toLocaleString()}</td>
                    <td className={`mono text-xs ${parseInt(r.n_dead_tup) > 10000 ? 'text-yellow-400' : 'text-gray-300'}`}>
                      {parseInt(r.n_dead_tup).toLocaleString()}
                    </td>
                    <td className={`mono text-xs ${parseFloat(r.dead_tup_pct ?? '0') > 10 ? 'text-red-400' : 'text-gray-300'}`}>
                      {r.dead_tup_pct ?? '0'}%
                    </td>
                    <td className="mono text-xs">{parseInt(r.seq_scan).toLocaleString()}</td>
                    <td className="mono text-xs">{parseInt(r.idx_scan ?? '0').toLocaleString()}</td>
                    <td>{formatDate(r.last_autovacuum || r.last_vacuum)}</td>
                    <td>{formatDate(r.last_autoanalyze || r.last_analyze)}</td>
                    <td className="mono text-xs">{r.total_size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'io' && (
        <div className="card overflow-x-auto">
          {io.loading && !io.data ? <LoadingState loading /> : io.error ? <LoadingState error={io.error} /> : (
            <table className="table-base">
              <thead><tr>
                <th>Schema</th><th>Table</th>
                <th>Heap Reads</th><th>Heap Hits</th><th>Heap Cache %</th>
                <th>Idx Reads</th><th>Idx Hits</th><th>Idx Cache %</th>
              </tr></thead>
              <tbody>
                {(io.data ?? []).map((r, i) => (
                  <tr key={i}>
                    <td className="mono text-xs text-gray-500">{r.schemaname}</td>
                    <td className="mono text-xs font-medium">{r.table_name}</td>
                    <td className="mono text-xs">{parseInt(r.heap_blks_read).toLocaleString()}</td>
                    <td className="mono text-xs">{parseInt(r.heap_blks_hit).toLocaleString()}</td>
                    <td>
                      <span className={`mono text-xs font-medium ${
                        r.heap_cache_hit_pct === null ? 'text-gray-500'
                          : parseFloat(r.heap_cache_hit_pct) >= 98 ? 'text-green-400'
                          : parseFloat(r.heap_cache_hit_pct) >= 90 ? 'text-yellow-400'
                          : 'text-red-400'
                      }`}>
                        {r.heap_cache_hit_pct ?? 'N/A'}%
                      </span>
                    </td>
                    <td className="mono text-xs">{parseInt(r.idx_blks_read ?? '0').toLocaleString()}</td>
                    <td className="mono text-xs">{parseInt(r.idx_blks_hit ?? '0').toLocaleString()}</td>
                    <td>
                      <span className={`mono text-xs font-medium ${
                        r.idx_cache_hit_pct === null ? 'text-gray-500'
                          : parseFloat(r.idx_cache_hit_pct) >= 98 ? 'text-green-400'
                          : parseFloat(r.idx_cache_hit_pct) >= 90 ? 'text-yellow-400'
                          : 'text-red-400'
                      }`}>
                        {r.idx_cache_hit_pct ?? 'N/A'}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'bloat' && (
        <div className="card overflow-x-auto">
          {bloat.loading && !bloat.data ? <LoadingState loading /> : bloat.error ? <LoadingState error={bloat.error} /> : bloat.data?.length === 0 ? (
            <p className="text-sm text-green-400 py-8 text-center">No significant table bloat.</p>
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>Schema</th><th>Table</th><th>Live Rows</th>
                <th>Dead Rows</th><th>Dead %</th><th>Last Vacuum</th><th>Size</th>
              </tr></thead>
              <tbody>
                {(bloat.data ?? []).map((r, i) => (
                  <tr key={i}>
                    <td className="mono text-xs text-gray-500">{r.schemaname}</td>
                    <td className="mono text-xs font-medium">{r.table_name}</td>
                    <td className="mono text-xs">{parseInt(r.n_live_tup).toLocaleString()}</td>
                    <td className="mono text-xs text-yellow-400">{parseInt(r.n_dead_tup).toLocaleString()}</td>
                    <td className={`mono text-xs font-medium ${parseFloat(r.dead_tup_pct ?? '0') > 20 ? 'text-red-400' : 'text-yellow-400'}`}>
                      {r.dead_tup_pct ?? '0'}%
                    </td>
                    <td>{formatDate(r.last_autovacuum || r.last_vacuum)}</td>
                    <td className="mono text-xs">{r.total_size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'maintenance' && (
        <div className="card overflow-x-auto">
          {maintenance.loading && !maintenance.data ? <LoadingState loading /> : maintenance.error ? <LoadingState error={maintenance.error} /> : maintenance.data?.length === 0 ? (
            <p className="text-sm text-green-400 py-8 text-center">All tables are healthy.</p>
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>Schema</th><th>Table</th><th>Issue</th>
                <th>Dead Rows</th><th>Mods Since Analyze</th>
                <th>Last Vacuum</th><th>Last Analyze</th><th>Size</th>
              </tr></thead>
              <tbody>
                {(maintenance.data ?? []).map((r, i) => (
                  <tr key={i}>
                    <td className="mono text-xs text-gray-500">{r.schemaname}</td>
                    <td className="mono text-xs font-medium">{r.table_name}</td>
                    <td className="flex gap-1 flex-wrap pt-2">
                      {parseInt(r.n_dead_tup) > parseInt(r.n_live_tup) * 0.1 && <span className="badge-red">Bloated</span>}
                      {!r.last_autovacuum && !r.last_vacuum && <span className="badge-yellow">No vacuum</span>}
                    </td>
                    <td className="mono text-xs text-red-400">{parseInt(r.n_dead_tup).toLocaleString()}</td>
                    <td className="mono text-xs">{parseInt((r as unknown as Record<string, string>).n_mod_since_analyze ?? '0').toLocaleString()}</td>
                    <td>{formatDate(r.last_autovacuum || r.last_vacuum)}</td>
                    <td>{formatDate(r.last_autoanalyze || r.last_analyze)}</td>
                    <td className="mono text-xs">{r.total_size}</td>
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
