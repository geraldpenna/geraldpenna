import { useState } from 'react';
import { useConnection } from '../hooks/useConnection';
import { api } from '../api/client';
import { Layout } from '../components/Layout';

interface PlanNode {
  'Node Type': string;
  'Plan Rows': number;
  'Actual Rows'?: number;
  'Plan Width': number;
  'Total Cost': number;
  'Startup Cost': number;
  'Actual Total Time'?: number;
  'Actual Startup Time'?: number;
  'Actual Loops'?: number;
  'Shared Hit Blocks'?: number;
  'Shared Read Blocks'?: number;
  'Temp Read Blocks'?: number;
  'Temp Written Blocks'?: number;
  'Filter'?: string;
  'Index Name'?: string;
  'Index Cond'?: string;
  'Relation Name'?: string;
  'Alias'?: string;
  'Join Type'?: string;
  Plans?: PlanNode[];
  [key: string]: unknown;
}

interface ExplainResult {
  plan: [{ Plan: PlanNode; 'Planning Time'?: number; 'Execution Time'?: number }];
  analyzed: boolean;
}

function costColor(cost: number, maxCost: number): string {
  const pct = cost / maxCost;
  if (pct > 0.7) return 'text-red-400';
  if (pct > 0.3) return 'text-yellow-400';
  return 'text-green-400';
}

function rowEstimateColor(planned: number, actual?: number): string {
  if (!actual) return 'text-gray-300';
  const ratio = actual / Math.max(planned, 1);
  if (ratio > 10 || ratio < 0.1) return 'text-red-400';
  if (ratio > 3 || ratio < 0.33) return 'text-yellow-400';
  return 'text-green-400';
}

function PlanNodeView({ node, depth, maxCost }: { node: PlanNode; depth: number; maxCost: number }) {
  const [collapsed, setCollapsed] = useState(false);
  const nodeType = node['Node Type'];
  const relation = node['Relation Name'] ? ` on ${node['Alias'] ?? node['Relation Name']}` : '';
  const indexName = node['Index Name'] ? ` using ${node['Index Name']}` : '';
  const hasChildren = node.Plans && node.Plans.length > 0;

  return (
    <div className="relative">
      <div
        className={`flex items-start gap-2 py-2 px-3 rounded-lg hover:bg-gray-800/40 cursor-pointer ${depth === 0 ? 'bg-gray-800/20' : ''}`}
        style={{ marginLeft: `${depth * 20}px` }}
        onClick={() => hasChildren && setCollapsed(c => !c)}
      >
        {hasChildren && (
          <span className="text-gray-600 text-xs mt-0.5 w-3 shrink-0">{collapsed ? '▶' : '▼'}</span>
        )}
        {!hasChildren && <span className="w-3 shrink-0" />}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-blue-300 text-sm mono">{nodeType}{relation}{indexName}</span>
            {node['Join Type'] && <span className="badge-gray text-xs">{node['Join Type']}</span>}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1">
            <span className={`mono text-xs ${costColor(node['Total Cost'], maxCost)}`}>
              cost={node['Startup Cost'].toFixed(2)}..{node['Total Cost'].toFixed(2)}
            </span>
            <span className="mono text-xs text-gray-400">
              rows={node['Plan Rows']} width={node['Plan Width']}
            </span>
            {node['Actual Total Time'] !== undefined && (
              <span className="mono text-xs text-purple-400">
                actual={node['Actual Startup Time']?.toFixed(2)}..{node['Actual Total Time'].toFixed(2)}ms
              </span>
            )}
            {node['Actual Rows'] !== undefined && (
              <span className={`mono text-xs ${rowEstimateColor(node['Plan Rows'], node['Actual Rows'])}`}>
                actual_rows={node['Actual Rows']} ×{node['Actual Loops']}
              </span>
            )}
            {node['Shared Hit Blocks'] !== undefined && (
              <span className="mono text-xs text-gray-500">
                shared_hit={node['Shared Hit Blocks']} read={node['Shared Read Blocks']}
              </span>
            )}
          </div>

          {node['Filter'] && <p className="mono text-xs text-orange-400 mt-0.5">Filter: {node['Filter']}</p>}
          {node['Index Cond'] && <p className="mono text-xs text-cyan-400 mt-0.5">Index Cond: {node['Index Cond']}</p>}
          {node['Temp Read Blocks'] !== undefined && node['Temp Read Blocks'] > 0 && (
            <p className="mono text-xs text-red-400 mt-0.5">⚠ Temp blocks read: {node['Temp Read Blocks']} written: {node['Temp Written Blocks']}</p>
          )}
        </div>
      </div>

      {!collapsed && node.Plans?.map((child, i) => (
        <PlanNodeView key={i} node={child} depth={depth + 1} maxCost={maxCost} />
      ))}
    </div>
  );
}

function findMaxCost(node: PlanNode): number {
  let max = node['Total Cost'];
  for (const child of node.Plans ?? []) {
    max = Math.max(max, findMaxCost(child));
  }
  return max;
}

export function Explain() {
  const { activeConn } = useConnection();
  const [sql, setSql] = useState('');
  const [analyze, setAnalyze] = useState(false);
  const [result, setResult] = useState<ExplainResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    if (!activeConn || !sql.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await api.db.explain(activeConn.id, sql, analyze) as ExplainResult;
      setResult(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const planRoot = result?.plan?.[0]?.Plan;
  const planningTime = result?.plan?.[0]?.['Planning Time'];
  const execTime = result?.plan?.[0]?.['Execution Time'];
  const maxCost = planRoot ? findMaxCost(planRoot) : 1;

  return (
    <Layout title="EXPLAIN Visualizer" subtitle="Visual query plan analysis">
      {!activeConn ? (
        <p className="text-gray-500 text-sm">Select a database connection first.</p>
      ) : (
        <>
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-300">Query — {activeConn.name}</h3>
              <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                <input type="checkbox" checked={analyze} onChange={e => setAnalyze(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-blue-600" />
                ANALYZE (actually executes)
              </label>
            </div>

            <textarea
              value={sql}
              onChange={e => setSql(e.target.value)}
              rows={6}
              placeholder="SELECT * FROM users WHERE created_at > NOW() - INTERVAL '30 days';"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-green-300 mono focus:outline-none focus:border-blue-500 resize-y"
            />

            <div className="flex items-center gap-3">
              <button
                onClick={run}
                disabled={loading || !sql.trim()}
                className="px-4 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                {loading ? 'Running…' : analyze ? 'EXPLAIN ANALYZE' : 'EXPLAIN'}
              </button>
              {analyze && (
                <p className="text-xs text-yellow-400">⚠ ANALYZE executes the query — use on read-only queries</p>
              )}
            </div>
          </div>

          {error && (
            <div className="card border-red-800">
              <p className="text-sm text-red-400 mono">{error}</p>
            </div>
          )}

          {result && planRoot && (
            <div className="card">
              {/* Summary bar */}
              <div className="flex flex-wrap gap-4 mb-4 pb-4 border-b border-gray-800">
                {planningTime !== undefined && (
                  <div>
                    <p className="text-xs text-gray-500">Planning Time</p>
                    <p className="mono text-sm font-semibold text-purple-400">{planningTime.toFixed(2)} ms</p>
                  </div>
                )}
                {execTime !== undefined && (
                  <div>
                    <p className="text-xs text-gray-500">Execution Time</p>
                    <p className={`mono text-sm font-semibold ${execTime > 1000 ? 'text-red-400' : execTime > 100 ? 'text-yellow-400' : 'text-green-400'}`}>
                      {execTime.toFixed(2)} ms
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-gray-500">Total Cost</p>
                  <p className="mono text-sm font-semibold text-blue-400">{planRoot['Total Cost'].toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Plan Rows</p>
                  <p className="mono text-sm font-semibold text-gray-200">{planRoot['Plan Rows'].toLocaleString()}</p>
                </div>

                {/* Legend */}
                <div className="ml-auto flex items-center gap-3 text-xs">
                  <span className="text-green-400">● Low cost</span>
                  <span className="text-yellow-400">● Medium</span>
                  <span className="text-red-400">● High cost</span>
                </div>
              </div>

              {/* Plan tree */}
              <div className="space-y-0.5 overflow-x-auto">
                <PlanNodeView node={planRoot} depth={0} maxCost={maxCost} />
              </div>

              {/* Raw JSON toggle */}
              <details className="mt-4">
                <summary className="text-xs text-gray-600 cursor-pointer hover:text-gray-400">Raw JSON</summary>
                <pre className="mt-2 text-xs mono text-gray-500 overflow-x-auto bg-gray-950 rounded-lg p-3">
                  {JSON.stringify(result.plan, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </>
      )}
    </Layout>
  );
}
