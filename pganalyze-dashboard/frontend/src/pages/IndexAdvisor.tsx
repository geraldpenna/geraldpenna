import { useState, useEffect, useCallback } from 'react';
import { useConnection } from '../hooks/useConnection';
import { api } from '../api/client';

type Tab = 'candidates' | 'correlation' | 'hypopg';

interface Candidate {
  schemaname: string;
  table_name: string;
  seq_scan: number;
  seq_tup_read: number;
  idx_scan: number;
  seq_scan_pct: number;
  n_live_tup: number;
  total_size: string;
  total_size_bytes: number;
  last_analyze: string | null;
  last_autoanalyze: string | null;
  index_count: number;
}

interface QueryCorrelation {
  table_name: string;
  schemaname: string;
  seq_scan: number;
  seq_tup_read: number;
  queryid: string;
  query: string;
  calls: number;
  avg_ms: number;
  total_ms: number;
  rows_per_call: number;
  cache_hit_pct: number;
}

interface HypopgResult {
  indexDef: string;
  hypopgResult: Record<string, string>;
  withIndex: unknown;
  withoutIndex: unknown;
}

interface TableDetail {
  indexes: {
    index_name: string;
    idx_scan: number;
    idx_tup_read: number;
    idx_tup_fetch: number;
    index_size: string;
    is_unique: boolean;
    is_primary: boolean;
    index_def: string;
    index_type: string;
  }[];
  columns: {
    column_name: string;
    data_type: string;
    not_null: boolean;
    n_distinct: number | null;
    correlation: number | null;
  }[];
  seqScan: {
    seq_scan: number;
    seq_tup_read: number;
    idx_scan: number;
    n_live_tup: number;
    n_dead_tup: number;
  };
}

function seqPctColor(pct: number) {
  if (pct >= 80) return 'text-red-400';
  if (pct >= 50) return 'text-yellow-400';
  return 'text-green-400';
}

function PlanNode({ node }: { node: Record<string, unknown> }) {
  const [open, setOpen] = useState(true);
  const children = (node['Plans'] as Record<string, unknown>[] | undefined) ?? [];
  const cost = node['Total Cost'] as number | undefined;
  const nodeType = node['Node Type'] as string | undefined;
  const rows = node['Plan Rows'] as number | undefined;
  const actualRows = node['Actual Rows'] as number | undefined;

  return (
    <div className="ml-4 border-l border-gray-700 pl-3 mt-1">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 text-sm text-left w-full hover:text-white text-gray-200"
      >
        <span className="text-gray-500 text-xs">{open ? '▾' : '▸'}</span>
        <span className="font-semibold">{nodeType}</span>
        {cost !== undefined && (
          <span className="text-xs text-gray-500">cost={cost.toFixed(2)}</span>
        )}
        {rows !== undefined && actualRows !== undefined && (
          <span className={`text-xs ${actualRows > rows * 10 ? 'text-red-400' : 'text-gray-500'}`}>
            rows est={rows} actual={actualRows}
          </span>
        )}
      </button>
      {open && children.map((child, i) => (
        <PlanNode key={i} node={child} />
      ))}
    </div>
  );
}

export function IndexAdvisor() {
  const { activeConn } = useConnection();
  const [tab, setTab] = useState<Tab>('candidates');

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [candLoading, setCandLoading] = useState(false);
  const [candErr, setCandErr] = useState('');

  const [correlations, setCorrelations] = useState<QueryCorrelation[]>([]);
  const [corrLoading, setCorrLoading] = useState(false);
  const [corrErr, setCorrErr] = useState('');

  const [selectedTable, setSelectedTable] = useState<{ schema: string; table: string } | null>(null);
  const [tableDetail, setTableDetail] = useState<TableDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [indexDef, setIndexDef] = useState('');
  const [testQuery, setTestQuery] = useState('');
  const [hypopgResult, setHypopgResult] = useState<HypopgResult | null>(null);
  const [hypopgLoading, setHypopgLoading] = useState(false);
  const [hypopgErr, setHypopgErr] = useState('');
  const [hypopgMissing, setHypopgMissing] = useState(false);

  const loadCandidates = useCallback(async () => {
    if (!activeConn) return;
    setCandLoading(true); setCandErr('');
    try {
      const rows = await api.db.indexAdvisor.candidates(activeConn.id) as Candidate[];
      setCandidates(rows);
    } catch (e) { setCandErr((e as Error).message); }
    finally { setCandLoading(false); }
  }, [activeConn]);

  const loadCorrelation = useCallback(async () => {
    if (!activeConn) return;
    setCorrLoading(true); setCorrErr('');
    try {
      const rows = await api.db.indexAdvisor.queryCorrelation(activeConn.id) as QueryCorrelation[];
      setCorrelations(rows);
    } catch (e) { setCorrErr((e as Error).message); }
    finally { setCorrLoading(false); }
  }, [activeConn]);

  useEffect(() => { if (tab === 'candidates') loadCandidates(); }, [tab, loadCandidates]);
  useEffect(() => { if (tab === 'correlation') loadCorrelation(); }, [tab, loadCorrelation]);

  async function loadTableDetail(schema: string, table: string) {
    if (!activeConn) return;
    setSelectedTable({ schema, table });
    setDetailLoading(true);
    try {
      const data = await api.db.indexAdvisor.tableDetail(activeConn.id, schema, table) as TableDetail;
      setTableDetail(data);
    } catch { setTableDetail(null); }
    finally { setDetailLoading(false); }
  }

  async function runHypopg() {
    if (!activeConn || !indexDef.trim() || !testQuery.trim()) return;
    setHypopgLoading(true); setHypopgErr(''); setHypopgResult(null); setHypopgMissing(false);
    try {
      const result = await api.db.indexAdvisor.hypopgTest(activeConn.id, indexDef.trim(), testQuery.trim()) as HypopgResult & { hypopg_missing?: boolean };
      if ('hypopg_missing' in result) {
        setHypopgMissing(true);
        setHypopgErr((result as unknown as { error: string }).error);
      } else {
        setHypopgResult(result);
      }
    } catch (e) { setHypopgErr((e as Error).message); }
    finally { setHypopgLoading(false); }
  }

  if (!activeConn) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-gray-500">
        Select a database connection to use the Index Advisor.
      </div>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'candidates', label: 'Candidates' },
    { id: 'correlation', label: 'Query Correlation' },
    { id: 'hypopg', label: 'HypoPG Tester' },
  ];

  return (
    <div className="min-h-screen bg-gray-950 p-6">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white">Index Advisor</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Identify missing indexes using sequential scan analysis, query correlation, and hypothetical index testing.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-gray-800">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t.id
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* CANDIDATES TAB */}
      {tab === 'candidates' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Tables with high sequential scan ratios — primary index candidates.
            </p>
            <button onClick={loadCandidates} className="text-xs text-blue-400 hover:text-blue-300">
              Refresh
            </button>
          </div>

          {candErr && <div className="text-red-400 text-sm bg-red-950/30 rounded p-3">{candErr}</div>}
          {candLoading && <div className="text-gray-500 text-sm">Loading...</div>}

          {!candLoading && candidates.length === 0 && !candErr && (
            <div className="text-gray-500 text-sm">No tables with high seq scan rates found (seq_scan &gt; 10, n_live_tup &gt; 5,000).</div>
          )}

          {candidates.length > 0 && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-800 text-xs text-gray-500 uppercase tracking-wide">
                    <th className="px-4 py-3 text-left">Table</th>
                    <th className="px-4 py-3 text-right">Seq Scans</th>
                    <th className="px-4 py-3 text-right">Seq %</th>
                    <th className="px-4 py-3 text-right">Live Rows</th>
                    <th className="px-4 py-3 text-right">Size</th>
                    <th className="px-4 py-3 text-right">Indexes</th>
                    <th className="px-4 py-3 text-left">Last Analyze</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((row, i) => (
                    <tr key={i} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                      <td className="px-4 py-2.5 font-mono text-gray-200">
                        <span className="text-gray-500">{row.schemaname}.</span>{row.table_name}
                      </td>
                      <td className="px-4 py-2.5 text-right text-gray-300">{row.seq_scan.toLocaleString()}</td>
                      <td className={`px-4 py-2.5 text-right font-semibold ${seqPctColor(Number(row.seq_scan_pct))}`}>
                        {row.seq_scan_pct}%
                      </td>
                      <td className="px-4 py-2.5 text-right text-gray-300">{row.n_live_tup.toLocaleString()}</td>
                      <td className="px-4 py-2.5 text-right text-gray-300">{row.total_size}</td>
                      <td className="px-4 py-2.5 text-right text-gray-300">{String(row.index_count)}</td>
                      <td className="px-4 py-2.5 text-gray-500 text-xs">
                        {row.last_analyze
                          ? new Date(row.last_analyze).toLocaleDateString()
                          : row.last_autoanalyze
                          ? new Date(row.last_autoanalyze).toLocaleDateString()
                          : <span className="text-red-400">Never</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          onClick={() => { setTab('candidates'); loadTableDetail(row.schemaname, row.table_name); }}
                          className="text-xs text-blue-400 hover:text-blue-300"
                        >
                          Drill in →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Table detail panel */}
          {selectedTable && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">
                  {selectedTable.schema}.{selectedTable.table}
                </h2>
                <button onClick={() => setSelectedTable(null)} className="text-xs text-gray-500 hover:text-gray-300">
                  Close
                </button>
              </div>

              {detailLoading && <p className="text-gray-500 text-sm">Loading...</p>}

              {tableDetail && (
                <div className="space-y-4">
                  {/* Seq scan stats */}
                  {tableDetail.seqScan && (
                    <div className="grid grid-cols-5 gap-3">
                      {[
                        ['Seq Scans', tableDetail.seqScan.seq_scan?.toLocaleString()],
                        ['Seq Rows Read', tableDetail.seqScan.seq_tup_read?.toLocaleString()],
                        ['Index Scans', tableDetail.seqScan.idx_scan?.toLocaleString()],
                        ['Live Rows', tableDetail.seqScan.n_live_tup?.toLocaleString()],
                        ['Dead Rows', tableDetail.seqScan.n_dead_tup?.toLocaleString()],
                      ].map(([label, val]) => (
                        <div key={label} className="bg-gray-800/60 rounded-lg p-3">
                          <p className="text-xs text-gray-500">{label}</p>
                          <p className="text-sm font-bold text-white mt-0.5">{val ?? '—'}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Existing indexes */}
                  <div>
                    <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                      Existing Indexes
                    </h3>
                    {tableDetail.indexes.length === 0 ? (
                      <p className="text-xs text-red-400">No indexes — table is always sequentially scanned.</p>
                    ) : (
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-gray-500 border-b border-gray-800">
                            <th className="text-left py-1.5 pr-3">Name</th>
                            <th className="text-right py-1.5 pr-3">Scans</th>
                            <th className="text-right py-1.5 pr-3">Size</th>
                            <th className="text-left py-1.5 pr-3">Type</th>
                            <th className="text-left py-1.5">Definition</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tableDetail.indexes.map((idx, i) => (
                            <tr key={i} className="border-b border-gray-800/40">
                              <td className="py-1.5 pr-3 font-mono text-gray-200">
                                {idx.index_name}
                                {idx.is_primary && <span className="ml-1 text-blue-400">[PK]</span>}
                                {idx.is_unique && !idx.is_primary && <span className="ml-1 text-purple-400">[UQ]</span>}
                              </td>
                              <td className="py-1.5 pr-3 text-right text-gray-300">{idx.idx_scan?.toLocaleString()}</td>
                              <td className="py-1.5 pr-3 text-right text-gray-300">{idx.index_size}</td>
                              <td className="py-1.5 pr-3 text-gray-400">{idx.index_type}</td>
                              <td className="py-1.5 font-mono text-gray-500 truncate max-w-xs" title={idx.index_def}>{idx.index_def}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* Column stats */}
                  <div>
                    <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
                      Column Statistics
                    </h3>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-gray-500 border-b border-gray-800">
                          <th className="text-left py-1.5 pr-3">Column</th>
                          <th className="text-left py-1.5 pr-3">Type</th>
                          <th className="text-right py-1.5 pr-3">n_distinct</th>
                          <th className="text-right py-1.5">Correlation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tableDetail.columns.map((col, i) => (
                          <tr key={i} className="border-b border-gray-800/40">
                            <td className="py-1.5 pr-3 font-mono text-gray-200">
                              {col.column_name}
                              {col.not_null && <span className="ml-1 text-gray-600">NN</span>}
                            </td>
                            <td className="py-1.5 pr-3 text-gray-400">{col.data_type}</td>
                            <td className="py-1.5 pr-3 text-right text-gray-300">
                              {col.n_distinct !== null ? col.n_distinct : <span className="text-gray-600">—</span>}
                            </td>
                            <td className={`py-1.5 text-right ${
                              col.correlation !== null && Math.abs(col.correlation) > 0.9
                                ? 'text-green-400'
                                : 'text-gray-300'
                            }`}>
                              {col.correlation !== null ? col.correlation.toFixed(3) : <span className="text-gray-600">—</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="text-xs text-gray-600 mt-1">
                      Correlation near ±1 = physical order matches logical order — ideal for range scans.
                      n_distinct &lt; 0 = fraction of rows; e.g. -0.05 ≈ 5% distinct.
                    </p>
                  </div>

                  {/* Suggest hypopg test */}
                  <div className="bg-blue-950/30 border border-blue-800/40 rounded-lg p-3">
                    <p className="text-xs text-blue-300 font-semibold mb-1">Next step: test a hypothetical index</p>
                    <p className="text-xs text-blue-400/70">
                      Switch to the <strong>HypoPG Tester</strong> tab to create a cost-free hypothetical index and compare
                      EXPLAIN plans before and after — without writing anything to disk.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* CORRELATION TAB */}
      {tab === 'correlation' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Slow queries correlated with high-seq-scan tables — shows which queries are driving the full scans.
            </p>
            <button onClick={loadCorrelation} className="text-xs text-blue-400 hover:text-blue-300">
              Refresh
            </button>
          </div>

          {corrErr && <div className="text-red-400 text-sm bg-red-950/30 rounded p-3">{corrErr}</div>}
          {corrLoading && <div className="text-gray-500 text-sm">Loading...</div>}

          {!corrLoading && correlations.length === 0 && !corrErr && (
            <div className="text-gray-500 text-sm">
              No correlated slow queries found. Requires pg_stat_statements and tables with seq_scan &gt; 10, n_live_tup &gt; 5,000.
            </div>
          )}

          {correlations.length > 0 && (
            <div className="space-y-3">
              {correlations.map((row, i) => (
                <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <span className="font-mono text-sm text-white">
                        <span className="text-gray-500">{row.schemaname}.</span>{row.table_name}
                      </span>
                      <span className="ml-3 text-xs text-gray-500">queryid: {row.queryid}</span>
                    </div>
                    <div className="flex gap-4 text-xs shrink-0">
                      <div className="text-center">
                        <p className="text-gray-500">Calls</p>
                        <p className="text-white font-semibold">{Number(row.calls).toLocaleString()}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-gray-500">Avg ms</p>
                        <p className={`font-semibold ${Number(row.avg_ms) > 100 ? 'text-red-400' : Number(row.avg_ms) > 20 ? 'text-yellow-400' : 'text-green-400'}`}>
                          {row.avg_ms}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-gray-500">Total s</p>
                        <p className="text-white font-semibold">{(Number(row.total_ms) / 1000).toFixed(1)}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-gray-500">Cache hit</p>
                        <p className={`font-semibold ${Number(row.cache_hit_pct) < 90 ? 'text-red-400' : 'text-green-400'}`}>
                          {row.cache_hit_pct}%
                        </p>
                      </div>
                    </div>
                  </div>
                  <pre className="text-xs font-mono text-gray-400 bg-gray-950 rounded p-3 overflow-x-auto whitespace-pre-wrap">
                    {row.query}
                  </pre>
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => {
                        setTestQuery(row.query.replace(/\$\d+/g, 'NULL'));
                        setIndexDef(`CREATE INDEX ON ${row.schemaname}.${row.table_name} (...)`);
                        setTab('hypopg');
                      }}
                      className="text-xs text-blue-400 hover:text-blue-300"
                    >
                      Test with HypoPG →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* HYPOPG TAB */}
      {tab === 'hypopg' && (
        <div className="space-y-4">
          <p className="text-sm text-gray-400">
            Create a hypothetical index without touching disk, then compare EXPLAIN plans before and after.
            Requires the <code className="text-blue-400 text-xs">hypopg</code> extension.
          </p>

          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Index Definition</label>
              <input
                type="text"
                value={indexDef}
                onChange={e => setIndexDef(e.target.value)}
                placeholder="CREATE INDEX ON myschema.mytable (column1, column2)"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 font-mono placeholder-gray-600 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Test Query (SELECT only)</label>
              <textarea
                value={testQuery}
                onChange={e => setTestQuery(e.target.value)}
                rows={4}
                placeholder="SELECT * FROM myschema.mytable WHERE column1 = 'value'"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 font-mono placeholder-gray-600 focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>
            <button
              onClick={runHypopg}
              disabled={hypopgLoading || !indexDef.trim() || !testQuery.trim()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm rounded-lg font-medium transition-colors"
            >
              {hypopgLoading ? 'Testing...' : 'Test Hypothetical Index'}
            </button>
          </div>

          {hypopgErr && (
            <div className={`text-sm rounded-lg p-3 ${hypopgMissing ? 'bg-yellow-950/30 border border-yellow-800/40 text-yellow-300' : 'bg-red-950/30 text-red-400'}`}>
              {hypopgErr}
              {hypopgMissing && (
                <div className="mt-2 font-mono text-xs text-yellow-400">
                  CREATE EXTENSION hypopg;
                </div>
              )}
            </div>
          )}

          {hypopgResult && (
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-red-400 mb-3">Without Index (current)</h3>
                <div className="bg-gray-950 rounded-lg p-3">
                  <PlanNode node={hypopgResult.withoutIndex as Record<string, unknown>} />
                </div>
              </div>
              <div className="bg-gray-900 border border-green-900/40 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-green-400 mb-1">With Hypothetical Index</h3>
                <p className="text-xs text-gray-500 mb-3 font-mono">{hypopgResult.hypopgResult?.hypopg_create_index}</p>
                <div className="bg-gray-950 rounded-lg p-3">
                  <PlanNode node={hypopgResult.withIndex as Record<string, unknown>} />
                </div>
              </div>
            </div>
          )}

          {hypopgResult && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <details>
                <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-300">
                  Raw EXPLAIN JSON
                </summary>
                <pre className="mt-2 text-xs font-mono text-gray-500 overflow-x-auto whitespace-pre-wrap">
                  {JSON.stringify({ withoutIndex: hypopgResult.withoutIndex, withIndex: hypopgResult.withIndex }, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
