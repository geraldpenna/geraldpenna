import { useApi } from '../hooks/useApi';
import { useConnection } from '../hooks/useConnection';
import { api } from '../api/client';
import { Layout } from '../components/Layout';
import { LoadingState } from '../components/LoadingState';
import { RefreshButton } from '../components/RefreshButton';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface VacuumCandidate {
  schemaname: string;
  table_name: string;
  n_live_tup: string;
  n_dead_tup: string;
  last_autovacuum: string | null;
  last_vacuum: string | null;
  vacuum_threshold: string;
  analyze_threshold: string;
  needs_vacuum: boolean;
  needs_analyze: boolean;
  vacuum_pct_of_threshold: string | null;
}

interface ActiveVacuum {
  pid: number;
  datname: string;
  table_name: string;
  phase: string;
  heap_blks_total: string;
  heap_blks_scanned: string;
  heap_blks_vacuumed: string;
  index_vacuum_count: string;
  pct_complete: string | null;
}

interface Wraparound {
  datname: string;
  xid_age: string;
  freeze_max_age: string;
  pct_toward_wraparound: string;
}

export function Vacuum() {
  const { activeConn } = useConnection();
  const id = activeConn?.id;
  const active = useApi<ActiveVacuum[]>(() => id ? api.db.vacuum.active(id) as Promise<ActiveVacuum[]> : Promise.resolve([]), [id]);
  const candidates = useApi<VacuumCandidate[]>(() => id ? api.db.vacuum.candidates(id) as Promise<VacuumCandidate[]> : Promise.resolve([]), [id]);
  const wraparound = useApi<Wraparound[]>(() => id ? api.db.vacuum.wraparound(id) as Promise<Wraparound[]> : Promise.resolve([]), [id]);

  const chartData = (candidates.data ?? [])
    .filter(c => c.vacuum_pct_of_threshold !== null)
    .sort((a, b) => parseFloat(b.vacuum_pct_of_threshold!) - parseFloat(a.vacuum_pct_of_threshold!))
    .slice(0, 15)
    .map(c => ({
      name: c.table_name,
      pct: parseFloat(c.vacuum_pct_of_threshold ?? '0'),
    }));

  const highRisk = (wraparound.data ?? []).filter(w => parseFloat(w.pct_toward_wraparound) > 50);

  return (
    <Layout
      title="Vacuum Monitor"
      subtitle="Autovacuum health and transaction ID wraparound risk"
      actions={<RefreshButton onClick={candidates.refresh} loading={candidates.loading} />}
    >
      {/* Active vacuum workers */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-300">Active Vacuum Workers</h3>
          <RefreshButton onClick={active.refresh} loading={active.loading} />
        </div>
        {active.loading && !active.data ? <LoadingState loading rows={2} /> : active.error ? <LoadingState error={active.error} /> :
          active.data?.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">No vacuum operations running.</p>
          ) : (
            <table className="table-base">
              <thead><tr>
                <th>PID</th><th>Database</th><th>Table</th><th>Phase</th>
                <th>Heap Scanned</th><th>Heap Vacuumed</th><th>Index Passes</th><th>Progress</th>
              </tr></thead>
              <tbody>
                {(active.data ?? []).map((v, i) => (
                  <tr key={i}>
                    <td className="mono text-xs">{v.pid}</td>
                    <td className="mono text-xs">{v.datname}</td>
                    <td className="mono text-xs font-medium">{v.table_name}</td>
                    <td><span className="badge-blue">{v.phase}</span></td>
                    <td className="mono text-xs">{parseInt(v.heap_blks_scanned ?? '0').toLocaleString()}</td>
                    <td className="mono text-xs">{parseInt(v.heap_blks_vacuumed ?? '0').toLocaleString()}</td>
                    <td className="mono text-xs">{v.index_vacuum_count}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-500 rounded-full" style={{ width: `${v.pct_complete ?? 0}%` }} />
                        </div>
                        <span className="mono text-xs text-gray-400">{v.pct_complete ?? 0}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
      </div>

      {/* Wraparound risk */}
      {highRisk.length > 0 && (
        <div className="card border-red-800">
          <h3 className="text-sm font-semibold text-red-400 mb-3">Transaction ID Wraparound Risk</h3>
          <table className="table-base">
            <thead><tr>
              <th>Database</th><th>XID Age</th><th>Freeze Max Age</th><th>% Toward Wraparound</th>
            </tr></thead>
            <tbody>
              {(wraparound.data ?? []).map((r, i) => (
                <tr key={i}>
                  <td className="mono text-xs font-medium">{r.datname}</td>
                  <td className="mono text-xs">{parseInt(r.xid_age).toLocaleString()}</td>
                  <td className="mono text-xs">{parseInt(r.freeze_max_age).toLocaleString()}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${parseFloat(r.pct_toward_wraparound) > 80 ? 'bg-red-500' : 'bg-yellow-500'}`}
                          style={{ width: `${Math.min(parseFloat(r.pct_toward_wraparound), 100)}%` }}
                        />
                      </div>
                      <span className={`mono text-xs font-medium ${parseFloat(r.pct_toward_wraparound) > 80 ? 'text-red-400' : 'text-yellow-400'}`}>
                        {r.pct_toward_wraparound}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Candidate chart */}
      <div className="card">
        <h3 className="text-sm font-semibold text-gray-300 mb-4">Tables Closest to Vacuum Threshold</h3>
        {candidates.loading && !candidates.data ? <LoadingState loading rows={3} /> : candidates.error ? <LoadingState error={candidates.error} /> : (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} layout="vertical" margin={{ left: 120, right: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" horizontal={false} />
                <XAxis type="number" domain={[0, 150]} tick={{ fill: '#6b7280', fontSize: 11 }} unit="%" />
                <YAxis dataKey="name" type="category" tick={{ fill: '#9ca3af', fontSize: 11 }} width={110} />
                <Tooltip
                  contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8 }}
                  formatter={(val: number) => [`${val}%`, '% of Threshold']}
                />
                <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                  {chartData.map((d, i) => (
                    <Cell key={i} fill={d.pct >= 100 ? '#ef4444' : d.pct >= 75 ? '#f59e0b' : '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* Table details */}
            <div className="mt-4 overflow-x-auto">
              <table className="table-base">
                <thead><tr>
                  <th>Schema</th><th>Table</th><th>Dead Rows</th>
                  <th>Threshold</th><th>% of Threshold</th>
                  <th>Needs Vacuum</th><th>Needs Analyze</th><th>Last Autovacuum</th>
                </tr></thead>
                <tbody>
                  {(candidates.data ?? []).slice(0, 20).map((c, i) => (
                    <tr key={i}>
                      <td className="mono text-xs text-gray-500">{c.schemaname}</td>
                      <td className="mono text-xs font-medium">{c.table_name}</td>
                      <td className="mono text-xs">{parseInt(c.n_dead_tup).toLocaleString()}</td>
                      <td className="mono text-xs">{parseInt(c.vacuum_threshold).toLocaleString()}</td>
                      <td>
                        <span className={`mono text-xs font-medium ${
                          parseFloat(c.vacuum_pct_of_threshold ?? '0') >= 100 ? 'text-red-400'
                            : parseFloat(c.vacuum_pct_of_threshold ?? '0') >= 75 ? 'text-yellow-400'
                            : 'text-gray-300'
                        }`}>
                          {c.vacuum_pct_of_threshold ?? '0'}%
                        </span>
                      </td>
                      <td>{c.needs_vacuum ? <span className="badge-red">YES</span> : <span className="badge-green">No</span>}</td>
                      <td>{c.needs_analyze ? <span className="badge-yellow">YES</span> : <span className="badge-green">No</span>}</td>
                      <td className="mono text-xs">{c.last_autovacuum ? new Date(c.last_autovacuum).toLocaleDateString() : <span className="text-gray-600">Never</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
