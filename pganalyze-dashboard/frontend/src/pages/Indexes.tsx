import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useConnection } from '../hooks/useConnection';
import { api } from '../api/client';
import { Layout } from '../components/Layout';
import { LoadingState } from '../components/LoadingState';
import { RefreshButton } from '../components/RefreshButton';

type Tab = 'usage' | 'missing' | 'duplicates' | 'bloat';

interface IndexUsage {
  schemaname: string;
  table_name: string;
  index_name: string;
  idx_scan: string;
  index_size: string;
  index_size_bytes: string;
  is_unique: boolean;
  is_primary: boolean;
  index_def: string;
}

interface MissingIndex {
  schemaname: string;
  table_name: string;
  seq_scan: string;
  seq_tup_read: string;
  idx_scan: string;
  idx_scan_pct: string | null;
  n_live_tup: string;
  total_size: string;
}

interface DuplicateIndex {
  table_name: string;
  indexes: string[];
  index_defs: string[];
}

interface BloatRow {
  schemaname: string;
  tablename: string;
  indexname: string;
  real_size: string;
  bloat_size: string;
  bloat_pct: string;
}

export function Indexes() {
  const { activeConn } = useConnection();
  const id = activeConn?.id;
  const [tab, setTab] = useState<Tab>('usage');

  const usage = useApi<IndexUsage[]>(() => id ? api.db.indexes.usage(id) as Promise<IndexUsage[]> : Promise.resolve([]), [id]);
  const missing = useApi<MissingIndex[]>(() => id ? api.db.indexes.missing(id) as Promise<MissingIndex[]> : Promise.resolve([]), [id]);
  const duplicates = useApi<DuplicateIndex[]>(() => id ? api.db.indexes.duplicates(id) as Promise<DuplicateIndex[]> : Promise.resolve([]), [id]);
  const bloat = useApi<BloatRow[]>(() => id ? api.db.indexes.bloat(id) as Promise<BloatRow[]> : Promise.resolve([]), [id]);

  const current = { usage, missing, duplicates, bloat }[tab];

  const unusedIndexes = (usage.data ?? []).filter(i => parseInt(i.idx_scan) === 0 && !i.is_primary && !i.is_unique);

  return (
    <Layout
      title="Index Analysis"
      subtitle="Usage, redundancy, and bloat"
      actions={<RefreshButton onClick={current.refresh} loading={current.loading} />}
    >
      {/* Summary badges */}
      <div className="flex gap-3 flex-wrap">
        <div className="card flex items-center gap-3 py-3 px-4">
          <div className="text-2xl font-bold text-red-400">{unusedIndexes.length}</div>
          <div>
            <p className="text-xs font-semibold text-gray-400">Unused Indexes</p>
            <p className="text-xs text-gray-600">0 scans since stats reset</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 py-3 px-4">
          <div className="text-2xl font-bold text-yellow-400">{duplicates.data?.length ?? '—'}</div>
          <div>
            <p className="text-xs font-semibold text-gray-400">Duplicate Sets</p>
            <p className="text-xs text-gray-600">Redundant index groups</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 py-3 px-4">
          <div className="text-2xl font-bold text-orange-400">{missing.data?.length ?? '—'}</div>
          <div>
            <p className="text-xs font-semibold text-gray-400">Missing Index Candidates</p>
            <p className="text-xs text-gray-600">High seq scan tables</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 w-fit">
        {(['usage', 'missing', 'duplicates', 'bloat'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg capitalize transition-colors ${
              tab === t ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Index Usage */}
      {tab === 'usage' && (
        <div className="card overflow-x-auto">
          {usage.loading && !usage.data ? <LoadingState loading /> : usage.error ? <LoadingState error={usage.error} /> : (
            <table className="table-base">
              <thead><tr>
                <th>Schema</th><th>Table</th><th>Index</th>
                <th>Scans</th><th>Size</th><th>Flags</th>
              </tr></thead>
              <tbody>
                {(usage.data ?? []).map((idx, i) => (
                  <tr key={i}>
                    <td className="mono text-xs text-gray-500">{idx.schemaname}</td>
                    <td className="mono text-xs">{idx.table_name}</td>
                    <td className="mono text-xs text-blue-300">{idx.index_name}</td>
                    <td>
                      <span className={`mono text-xs font-medium ${parseInt(idx.idx_scan) === 0 ? 'text-red-400' : parseInt(idx.idx_scan) < 100 ? 'text-yellow-400' : 'text-green-400'}`}>
                        {parseInt(idx.idx_scan).toLocaleString()}
                      </span>
                    </td>
                    <td className="mono text-xs">{idx.index_size}</td>
                    <td className="flex gap-1 flex-wrap">
                      {idx.is_primary && <span className="badge-blue">PK</span>}
                      {idx.is_unique && <span className="badge-gray">UNIQUE</span>}
                      {parseInt(idx.idx_scan) === 0 && !idx.is_primary && <span className="badge-red">UNUSED</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Missing indexes */}
      {tab === 'missing' && (
        <div className="card overflow-x-auto">
          {missing.loading && !missing.data ? <LoadingState loading /> : missing.error ? <LoadingState error={missing.error} /> : missing.data?.length === 0 ? (
            <p className="text-sm text-green-400 py-8 text-center">No obvious missing index candidates.</p>
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>Schema</th><th>Table</th><th>Seq Scans</th>
                <th>Seq Tup Read</th><th>Idx Scan %</th><th>Live Rows</th><th>Size</th>
              </tr></thead>
              <tbody>
                {(missing.data ?? []).map((r, i) => (
                  <tr key={i}>
                    <td className="mono text-xs text-gray-500">{r.schemaname}</td>
                    <td className="mono text-xs">{r.table_name}</td>
                    <td className="mono text-xs text-red-400">{parseInt(r.seq_scan).toLocaleString()}</td>
                    <td className="mono text-xs">{parseInt(r.seq_tup_read).toLocaleString()}</td>
                    <td className="mono text-xs">{r.idx_scan_pct ?? '0'}%</td>
                    <td className="mono text-xs">{parseInt(r.n_live_tup).toLocaleString()}</td>
                    <td className="mono text-xs">{r.total_size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Duplicates */}
      {tab === 'duplicates' && (
        <div className="space-y-3">
          {duplicates.loading && !duplicates.data ? <LoadingState loading /> : duplicates.error ? <LoadingState error={duplicates.error} /> : duplicates.data?.length === 0 ? (
            <div className="card"><p className="text-sm text-green-400 py-8 text-center">No duplicate indexes detected.</p></div>
          ) : (
            (duplicates.data ?? []).map((d, i) => (
              <div key={i} className="card space-y-2">
                <p className="text-sm font-semibold text-gray-200 mono">{d.table_name}</p>
                {d.indexes.map((idx, j) => (
                  <div key={j} className="bg-gray-800/50 rounded-lg px-3 py-2">
                    <p className="mono text-xs text-yellow-400">{idx}</p>
                    <p className="mono text-xs text-gray-500 mt-1">{d.index_defs[j]}</p>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {/* Bloat */}
      {tab === 'bloat' && (
        <div className="card overflow-x-auto">
          {bloat.loading && !bloat.data ? <LoadingState loading /> : bloat.error ? <LoadingState error={bloat.error} /> : bloat.data?.length === 0 ? (
            <p className="text-sm text-green-400 py-8 text-center">No significant index bloat detected.</p>
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>Schema</th><th>Table</th><th>Index</th>
                <th>Real Size</th><th>Bloat</th><th>Bloat %</th>
              </tr></thead>
              <tbody>
                {(bloat.data ?? []).map((r, i) => (
                  <tr key={i}>
                    <td className="mono text-xs text-gray-500">{r.schemaname}</td>
                    <td className="mono text-xs">{r.tablename}</td>
                    <td className="mono text-xs text-blue-300">{r.indexname}</td>
                    <td className="mono text-xs">{r.real_size}</td>
                    <td className="mono text-xs text-yellow-400">{r.bloat_size}</td>
                    <td>
                      <span className={`mono text-xs font-medium ${parseFloat(r.bloat_pct) > 50 ? 'text-red-400' : 'text-yellow-400'}`}>
                        {r.bloat_pct}%
                      </span>
                    </td>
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
