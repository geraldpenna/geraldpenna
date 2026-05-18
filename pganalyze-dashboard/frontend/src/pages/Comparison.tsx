import { Layout } from '../components/Layout';

interface Feature {
  category: string;
  feature: string;
  pgInsights: boolean | string;
  pgAnalyzer: boolean | string;
  detail: string;
}

const features: Feature[] = [
  // Auth & Access
  { category: 'Security', feature: 'Login / Authentication', pgInsights: false, pgAnalyzer: true, detail: 'JWT-based login with 8-hour tokens' },
  { category: 'Security', feature: 'Role-based access (admin/viewer)', pgInsights: false, pgAnalyzer: true, detail: 'Admins manage connections; viewers are read-only' },
  { category: 'Security', feature: 'Change password', pgInsights: false, pgAnalyzer: true, detail: 'Self-service password management' },
  { category: 'Security', feature: 'User management', pgInsights: false, pgAnalyzer: true, detail: 'Admin can create additional users' },

  // Multi-DB
  { category: 'Multi-Database', feature: 'Connect multiple databases', pgInsights: false, pgAnalyzer: true, detail: 'Register unlimited Postgres instances' },
  { category: 'Multi-Database', feature: 'Database switcher in UI', pgInsights: false, pgAnalyzer: true, detail: 'One-click switch with color-coded labels' },
  { category: 'Multi-Database', feature: 'Per-DB connection health status', pgInsights: false, pgAnalyzer: true, detail: 'Live OK/Error indicator per connection' },
  { category: 'Multi-Database', feature: 'SSL support per connection', pgInsights: 'Global only', pgAnalyzer: true, detail: 'SSL configured per registered database' },

  // Monitoring Views
  { category: 'Monitoring', feature: 'Overview / health summary', pgInsights: true, pgAnalyzer: true, detail: '' },
  { category: 'Monitoring', feature: 'Query performance (pg_stat_statements)', pgInsights: true, pgAnalyzer: true, detail: '' },
  { category: 'Monitoring', feature: 'Sort queries by total/avg/calls/rows', pgInsights: 'Partial', pgAnalyzer: true, detail: 'Full multi-column sort with % of total time' },
  { category: 'Monitoring', feature: 'Active sessions (pg_stat_activity)', pgInsights: true, pgAnalyzer: true, detail: '' },
  { category: 'Monitoring', feature: 'Lock blocking chain detection', pgInsights: false, pgAnalyzer: true, detail: 'Shows blocked PID, blocking PID, and both queries' },
  { category: 'Monitoring', feature: 'Table statistics', pgInsights: true, pgAnalyzer: true, detail: '' },
  { category: 'Monitoring', feature: 'Table I/O cache hit ratios', pgInsights: false, pgAnalyzer: true, detail: 'Heap and index cache hit % per table' },
  { category: 'Monitoring', feature: 'Tables needing maintenance', pgInsights: false, pgAnalyzer: true, detail: 'Auto-flags tables with bloat or no vacuum' },
  { category: 'Monitoring', feature: 'Index usage analysis', pgInsights: true, pgAnalyzer: true, detail: '' },
  { category: 'Monitoring', feature: 'Unused index detection', pgInsights: 'Partial', pgAnalyzer: true, detail: 'Flags zero-scan indexes with size waste' },
  { category: 'Monitoring', feature: 'Duplicate / redundant index detection', pgInsights: false, pgAnalyzer: true, detail: 'Groups indexes sharing the same indkey' },
  { category: 'Monitoring', feature: 'Missing index candidates', pgInsights: false, pgAnalyzer: true, detail: 'High seq-scan tables with large live row counts' },
  { category: 'Monitoring', feature: 'Index bloat estimation', pgInsights: false, pgAnalyzer: true, detail: 'B-tree bloat ratio per index' },
  { category: 'Monitoring', feature: 'Vacuum monitoring', pgInsights: true, pgAnalyzer: true, detail: '' },
  { category: 'Monitoring', feature: 'Live vacuum progress', pgInsights: false, pgAnalyzer: true, detail: 'pg_stat_progress_vacuum with % complete bar' },
  { category: 'Monitoring', feature: 'Autovacuum threshold candidates', pgInsights: false, pgAnalyzer: true, detail: 'Tables ranked by % toward vacuum threshold' },
  { category: 'Monitoring', feature: 'Transaction ID wraparound risk', pgInsights: false, pgAnalyzer: true, detail: 'XID age vs freeze_max_age with % risk bar' },
  { category: 'Monitoring', feature: 'Connection capacity (max_connections %)', pgInsights: false, pgAnalyzer: true, detail: 'Visual capacity bar vs max_connections' },
  { category: 'Monitoring', feature: 'Connections by user / application', pgInsights: false, pgAnalyzer: true, detail: 'Breakdown tables + pie chart by state' },
  { category: 'Monitoring', feature: 'Idle-in-transaction detection', pgInsights: false, pgAnalyzer: true, detail: 'Flags sessions holding open transactions' },
  { category: 'Monitoring', feature: 'Wait event analysis', pgInsights: false, pgAnalyzer: true, detail: 'Grouped wait events with counts' },
  { category: 'Monitoring', feature: 'Replication lag monitoring', pgInsights: false, pgAnalyzer: true, detail: 'Write/flush/replay lag per standby' },
  { category: 'Monitoring', feature: 'Primary / replica detection', pgInsights: false, pgAnalyzer: true, detail: 'Auto-detects pg_is_in_recovery()' },
  { category: 'Monitoring', feature: 'Server configuration viewer', pgInsights: 'Settings page', pgAnalyzer: true, detail: '12 key parameters displayed on Overview' },
  { category: 'Monitoring', feature: 'Background writer statistics', pgInsights: false, pgAnalyzer: true, detail: 'Checkpoint counts, buffer writes' },
  { category: 'Monitoring', feature: 'Temp file / work_mem spill tracking', pgInsights: false, pgAnalyzer: true, detail: 'Flagged on Overview as warning' },
  { category: 'Monitoring', feature: 'Deadlock count tracking', pgInsights: false, pgAnalyzer: true, detail: 'Highlighted red when > 0' },

  // History
  { category: 'Historical Metrics', feature: 'Time-series metric collection', pgInsights: false, pgAnalyzer: true, detail: 'Collects 12 metrics every 5 minutes' },
  { category: 'Historical Metrics', feature: 'Cache hit ratio trend chart', pgInsights: false, pgAnalyzer: true, detail: '3h / 6h / 24h / 48h / 7d windows' },
  { category: 'Historical Metrics', feature: 'Connection count trend chart', pgInsights: false, pgAnalyzer: true, detail: 'Total and active over time' },
  { category: 'Historical Metrics', feature: 'Tuple activity trend chart', pgInsights: false, pgAnalyzer: true, detail: 'Inserts, updates, deletes over time' },
  { category: 'Historical Metrics', feature: 'Transaction rate trend chart', pgInsights: false, pgAnalyzer: true, detail: 'Commits vs rollbacks over time' },
  { category: 'Historical Metrics', feature: 'Database size growth chart', pgInsights: false, pgAnalyzer: true, detail: 'Storage growth trend' },
  { category: 'Historical Metrics', feature: '30-day metric retention', pgInsights: false, pgAnalyzer: true, detail: 'Auto-pruned SQLite store' },

  // Alerting
  { category: 'Alerting', feature: 'Configurable alert rules', pgInsights: false, pgAnalyzer: true, detail: 'Any metric with operator + threshold' },
  { category: 'Alerting', feature: 'Warning / critical severity levels', pgInsights: false, pgAnalyzer: true, detail: '' },
  { category: 'Alerting', feature: 'Auto-resolve when metric recovers', pgInsights: false, pgAnalyzer: true, detail: 'Open alerts close automatically' },
  { category: 'Alerting', feature: 'Email notifications (SMTP)', pgInsights: false, pgAnalyzer: true, detail: 'Via nodemailer + SMTP_URL env var' },
  { category: 'Alerting', feature: 'Webhook notifications (Slack / PagerDuty)', pgInsights: false, pgAnalyzer: true, detail: 'HTTP POST with JSON payload' },
  { category: 'Alerting', feature: 'Alert event history', pgInsights: false, pgAnalyzer: true, detail: 'Fired/resolved timestamps with values' },
  { category: 'Alerting', feature: 'Per-database or global rules', pgInsights: false, pgAnalyzer: true, detail: 'Rule can target one DB or all' },

  // EXPLAIN
  { category: 'Query Analysis', feature: 'EXPLAIN plan visualizer', pgInsights: false, pgAnalyzer: true, detail: 'Visual tree with cost heatmap' },
  { category: 'Query Analysis', feature: 'EXPLAIN ANALYZE support', pgInsights: false, pgAnalyzer: true, detail: 'Actual rows, timing, block stats' },
  { category: 'Query Analysis', feature: 'Row estimate accuracy highlighting', pgInsights: false, pgAnalyzer: true, detail: 'Red when actual vs planned diverges >10x' },
  { category: 'Query Analysis', feature: 'Planning vs execution time display', pgInsights: false, pgAnalyzer: true, detail: '' },
  { category: 'Query Analysis', feature: 'Temp block warning in plan', pgInsights: false, pgAnalyzer: true, detail: 'Flags work_mem spills inside plan nodes' },
  { category: 'Query Analysis', feature: 'Raw JSON plan toggle', pgInsights: false, pgAnalyzer: true, detail: 'Collapsible raw EXPLAIN FORMAT JSON' },

  // Deployment
  { category: 'Deployment', feature: 'Docker Compose (one command)', pgInsights: false, pgAnalyzer: true, detail: 'docker compose up — frontend + backend' },
  { category: 'Deployment', feature: 'No external database required', pgInsights: true, pgAnalyzer: true, detail: 'SQLite for internal state' },
  { category: 'Deployment', feature: 'Persistent metrics volume', pgInsights: false, pgAnalyzer: true, detail: 'Docker named volume survives restarts' },
  { category: 'Deployment', feature: 'Self-hosted (data never leaves your network)', pgInsights: true, pgAnalyzer: true, detail: '' },
];

const categories = [...new Set(features.map(f => f.category))];

function Check({ val }: { val: boolean | string }) {
  if (val === true) return <span className="text-green-400 text-base">✓</span>;
  if (val === false) return <span className="text-gray-700 text-base">✗</span>;
  return <span className="text-yellow-400 text-xs font-medium">{val}</span>;
}

export function Comparison() {
  const pgInsightCount = features.filter(f => f.pgInsights === true).length;
  const pgAnalyzerCount = features.filter(f => f.pgAnalyzer === true).length;

  return (
    <Layout title="Feature Comparison" subtitle="PG Analyzer vs pg-insights">
      {/* Score cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card text-center py-6">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">pg-insights</p>
          <p className="text-4xl font-bold text-gray-400">{pgInsightCount}</p>
          <p className="text-xs text-gray-600 mt-1">of {features.length} features</p>
        </div>
        <div className="card text-center py-6 border-blue-800/50">
          <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-2">PG Analyzer</p>
          <p className="text-4xl font-bold text-blue-400">{pgAnalyzerCount}</p>
          <p className="text-xs text-gray-600 mt-1">of {features.length} features</p>
        </div>
      </div>

      {/* Key differentiators callout */}
      <div className="card border-blue-800/50 bg-blue-950/20">
        <h3 className="text-sm font-semibold text-blue-300 mb-3">Key Differentiators</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Authentication', icon: '🔐', sub: 'JWT login + roles' },
            { label: 'Multi-Database', icon: '🗄️', sub: 'Unlimited instances' },
            { label: 'Alerting', icon: '🔔', sub: 'Email + Webhook' },
            { label: 'EXPLAIN Visualizer', icon: '🌳', sub: 'Cost heatmap tree' },
            { label: 'Metrics History', icon: '📈', sub: '30-day time-series' },
            { label: 'Wraparound Risk', icon: '⚠️', sub: 'XID age tracking' },
            { label: 'Lock Detection', icon: '🔒', sub: 'Blocking chain view' },
            { label: 'Replication Lag', icon: '⚡', sub: 'Per-standby lag' },
          ].map(d => (
            <div key={d.label} className="bg-gray-900 rounded-xl px-3 py-3 text-center">
              <p className="text-xl mb-1">{d.icon}</p>
              <p className="text-xs font-semibold text-gray-200">{d.label}</p>
              <p className="text-xs text-gray-500 mt-0.5">{d.sub}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Feature table by category */}
      {categories.map(cat => (
        <div key={cat} className="card overflow-x-auto">
          <h3 className="text-sm font-semibold text-gray-200 mb-4">{cat}</h3>
          <table className="table-base">
            <thead>
              <tr>
                <th className="w-1/2">Feature</th>
                <th className="w-1/6 text-center">pg-insights</th>
                <th className="w-1/6 text-center text-blue-400">PG Analyzer</th>
                <th className="w-1/4">Notes</th>
              </tr>
            </thead>
            <tbody>
              {features.filter(f => f.category === cat).map((f, i) => (
                <tr key={i} className={f.pgInsights === false && f.pgAnalyzer === true ? 'bg-blue-950/10' : ''}>
                  <td className="text-sm text-gray-300">{f.feature}</td>
                  <td className="text-center"><Check val={f.pgInsights} /></td>
                  <td className="text-center"><Check val={f.pgAnalyzer} /></td>
                  <td className="text-xs text-gray-500">{f.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      <p className="text-xs text-gray-600">
        pg-insights feature data based on v0.1 UI analysis (Next.js, single DATABASE_URL, no auth layer).
        PG Analyzer v2.0.0.
      </p>
    </Layout>
  );
}
