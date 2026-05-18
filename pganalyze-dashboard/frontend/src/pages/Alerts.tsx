import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useConnection } from '../hooks/useConnection';
import { api, AlertRule, AlertEvent, NewAlertRule } from '../api/client';
import { Layout } from '../components/Layout';
import { LoadingState } from '../components/LoadingState';
import { RefreshButton } from '../components/RefreshButton';

const METRICS: { value: string; label: string; unit: string }[] = [
  { value: 'cache_hit_pct', label: 'Cache Hit %', unit: '%' },
  { value: 'active_conns', label: 'Active Connections', unit: '' },
  { value: 'total_conns', label: 'Total Connections', unit: '' },
  { value: 'deadlocks', label: 'Deadlocks (cumulative)', unit: '' },
  { value: 'temp_files', label: 'Temp Files (cumulative)', unit: '' },
  { value: 'xact_rollback', label: 'Rollbacks (cumulative)', unit: '' },
  { value: 'checkpoints_req', label: 'Checkpoints (requested)', unit: '' },
];

type Tab = 'rules' | 'open' | 'history';

export function Alerts() {
  const { connections, activeConn } = useConnection();
  const [tab, setTab] = useState<Tab>('open');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<Partial<NewAlertRule>>({ severity: 'warning', operator: '>' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const rules = useApi<AlertRule[]>(api.alerts.listRules);
  const open = useApi<AlertEvent[]>(api.alerts.openAlerts);
  const events = useApi<AlertEvent[]>(() => api.alerts.events(100));

  const saveRule = async () => {
    if (!form.name || !form.metric || !form.operator || form.threshold === undefined) {
      setFormError('Name, metric, operator, and threshold are required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.alerts.createRule(form as NewAlertRule);
      setShowForm(false);
      setForm({ severity: 'warning', operator: '>' });
      rules.refresh();
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleRule = async (rule: AlertRule) => {
    await api.alerts.updateRule(rule.id, { enabled: !rule.enabled });
    rules.refresh();
  };

  const deleteRule = async (id: number) => {
    if (!confirm('Delete this alert rule?')) return;
    await api.alerts.deleteRule(id);
    rules.refresh();
  };

  return (
    <Layout
      title="Alerts"
      subtitle="Configurable thresholds with email/webhook notifications"
      actions={
        <div className="flex items-center gap-2">
          {open.data && open.data.length > 0 && (
            <span className="badge-red">{open.data.length} open</span>
          )}
          <RefreshButton onClick={open.refresh} loading={open.loading} />
          <button
            onClick={() => setShowForm(s => !s)}
            className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            + New Rule
          </button>
        </div>
      }
    >
      {/* Create rule form */}
      {showForm && (
        <div className="card space-y-4 border-blue-800">
          <h3 className="text-sm font-semibold text-gray-200">New Alert Rule</h3>
          {formError && <p className="text-sm text-red-400">{formError}</p>}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-gray-400">Rule Name</label>
              <input value={form.name ?? ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Low cache hit"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-400">Database (optional — leave blank for all)</label>
              <select value={form.conn_id ?? ''} onChange={e => setForm(f => ({ ...f, conn_id: e.target.value ? parseInt(e.target.value) : undefined }))}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500">
                <option value="">All databases</option>
                {connections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-400">Metric</label>
              <select value={form.metric ?? ''} onChange={e => setForm(f => ({ ...f, metric: e.target.value }))}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500">
                <option value="">Select metric…</option>
                {METRICS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-400">Condition</label>
              <div className="flex gap-2">
                <select value={form.operator ?? '>'} onChange={e => setForm(f => ({ ...f, operator: e.target.value as '<' | '>' }))}
                  className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500">
                  <option value=">">{'>'}</option>
                  <option value="<">{'<'}</option>
                  <option value=">=">{'>='}</option>
                  <option value="<=">{'<='}</option>
                </select>
                <input type="number" value={form.threshold ?? ''} onChange={e => setForm(f => ({ ...f, threshold: parseFloat(e.target.value) }))}
                  placeholder="Threshold"
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-400">Severity</label>
              <select value={form.severity ?? 'warning'} onChange={e => setForm(f => ({ ...f, severity: e.target.value as 'warning' | 'critical' }))}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500">
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-400">Email (optional)</label>
              <input value={form.notify_email ?? ''} onChange={e => setForm(f => ({ ...f, notify_email: e.target.value }))}
                placeholder="alert@example.com"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500" />
            </div>
            <div className="col-span-2 space-y-1">
              <label className="text-xs text-gray-400">Webhook URL (optional)</label>
              <input value={form.notify_webhook ?? ''} onChange={e => setForm(f => ({ ...f, notify_webhook: e.target.value }))}
                placeholder="https://hooks.slack.com/..."
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500" />
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowForm(false)} className="px-4 py-1.5 text-sm text-gray-400 hover:text-gray-200 transition-colors">Cancel</button>
            <button onClick={saveRule} disabled={saving}
              className="px-4 py-1.5 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50 transition-colors">
              {saving ? 'Saving…' : 'Create Rule'}
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 w-fit">
        {([
          { key: 'open', label: `Open Alerts${open.data?.length ? ` (${open.data.length})` : ''}` },
          { key: 'rules', label: `Rules${rules.data?.length ? ` (${rules.data.length})` : ''}` },
          { key: 'history', label: 'History' },
        ] as { key: Tab; label: string }[]).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors ${tab === t.key ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Open alerts */}
      {tab === 'open' && (
        <div className="card">
          {open.loading ? <LoadingState loading rows={3} /> : open.data?.length === 0 ? (
            <p className="text-sm text-green-400 py-8 text-center">No open alerts. All clear.</p>
          ) : (
            <table className="table-base">
              <thead><tr><th>Severity</th><th>Rule</th><th>Metric</th><th>Value</th><th>Database</th><th>Fired</th></tr></thead>
              <tbody>
                {(open.data ?? []).map((e, i) => (
                  <tr key={i}>
                    <td><span className={e.severity === 'critical' ? 'badge-red' : 'badge-yellow'}>{e.severity}</span></td>
                    <td className="font-medium text-gray-200">{e.rule_name}</td>
                    <td className="mono text-xs">{e.metric}</td>
                    <td className="mono text-xs font-medium text-red-400">{e.value}</td>
                    <td className="mono text-xs text-gray-500">{connections.find(c => c.id === e.conn_id)?.name ?? e.conn_id}</td>
                    <td className="mono text-xs text-gray-500">{new Date(e.fired_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Rules list */}
      {tab === 'rules' && (
        <div className="card overflow-x-auto">
          {rules.loading ? <LoadingState loading rows={4} /> : rules.data?.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">No alert rules. Create one above.</p>
          ) : (
            <table className="table-base">
              <thead><tr><th>Enabled</th><th>Name</th><th>Condition</th><th>Severity</th><th>Notify</th><th>DB</th><th></th></tr></thead>
              <tbody>
                {(rules.data ?? []).map((r, i) => (
                  <tr key={i}>
                    <td>
                      <button onClick={() => toggleRule(r)}
                        className={`w-8 h-4 rounded-full transition-colors relative ${r.enabled ? 'bg-blue-600' : 'bg-gray-700'}`}>
                        <span className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${r.enabled ? 'left-4' : 'left-0.5'}`} />
                      </button>
                    </td>
                    <td className="font-medium">{r.name}</td>
                    <td className="mono text-xs">{r.metric} {r.operator} {r.threshold}</td>
                    <td><span className={r.severity === 'critical' ? 'badge-red' : 'badge-yellow'}>{r.severity}</span></td>
                    <td className="mono text-xs text-gray-500">
                      {r.notify_email ? '✉ ' + r.notify_email : ''}
                      {r.notify_webhook ? '⚡ webhook' : ''}
                      {!r.notify_email && !r.notify_webhook ? '—' : ''}
                    </td>
                    <td className="mono text-xs text-gray-500">
                      {r.conn_id ? connections.find(c => c.id === r.conn_id)?.name ?? r.conn_id : 'All'}
                    </td>
                    <td>
                      <button onClick={() => deleteRule(r.id)}
                        className="text-gray-600 hover:text-red-400 transition-colors text-xs">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* History */}
      {tab === 'history' && (
        <div className="card overflow-x-auto">
          {events.loading ? <LoadingState loading rows={6} /> : events.data?.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">No alert history.</p>
          ) : (
            <table className="table-base">
              <thead><tr><th>Severity</th><th>Rule</th><th>Status</th><th>Value</th><th>Fired</th><th>Resolved</th></tr></thead>
              <tbody>
                {(events.data ?? []).map((e, i) => (
                  <tr key={i}>
                    <td><span className={e.severity === 'critical' ? 'badge-red' : 'badge-yellow'}>{e.severity}</span></td>
                    <td className="font-medium">{e.rule_name}</td>
                    <td>{e.resolved_at ? <span className="badge-green">Resolved</span> : <span className="badge-red">Open</span>}</td>
                    <td className="mono text-xs">{e.value}</td>
                    <td className="mono text-xs text-gray-500">{new Date(e.fired_at).toLocaleString()}</td>
                    <td className="mono text-xs text-gray-500">{e.resolved_at ? new Date(e.resolved_at).toLocaleString() : '—'}</td>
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
