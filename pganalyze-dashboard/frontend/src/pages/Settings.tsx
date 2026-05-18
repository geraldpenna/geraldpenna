import { useState } from 'react';
import { useConnection } from '../hooks/useConnection';
import { useAuth } from '../hooks/useAuth';
import { api, NewConnection, DbConnectionRow } from '../api/client';
import { Layout } from '../components/Layout';
import { useApi } from '../hooks/useApi';

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#a78bfa', '#ec4899', '#14b8a6', '#f97316'];

const emptyConn: Partial<NewConnection> = { port: 5432, ssl: false, color: COLORS[0] };

export function Settings() {
  const { connections, activeConn, reload } = useConnection();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [showConnForm, setShowConnForm] = useState(false);
  const [editConn, setEditConn] = useState<Partial<NewConnection>>(emptyConn);
  const [editId, setEditId] = useState<number | null>(null);
  const [connSaving, setConnSaving] = useState(false);
  const [connError, setConnError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<number, { ok: boolean; msg?: string }>>({});

  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  const users = useApi(() => isAdmin ? api.auth.listUsers() : Promise.resolve([]), []);

  const openCreate = () => { setEditId(null); setEditConn(emptyConn); setConnError(null); setShowConnForm(true); };
  const openEdit = (c: DbConnectionRow) => {
    setEditId(c.id);
    setEditConn({ name: c.name, host: c.host, port: c.port, database: c.database, username: c.username, password: '', ssl: !!c.ssl, color: c.color });
    setConnError(null);
    setShowConnForm(true);
  };

  const saveConn = async () => {
    if (!editConn.name || !editConn.host || !editConn.database || !editConn.username) {
      setConnError('Name, host, database, username required.'); return;
    }
    setConnSaving(true); setConnError(null);
    try {
      if (editId !== null) {
        await api.dbConnections.update(editId, editConn as Partial<NewConnection>);
      } else {
        if (!editConn.password) { setConnError('Password required for new connection.'); setConnSaving(false); return; }
        await api.dbConnections.create(editConn as NewConnection);
      }
      setShowConnForm(false);
      reload();
    } catch (e) {
      setConnError((e as Error).message);
    } finally {
      setConnSaving(false);
    }
  };

  const testConn = async (id: number) => {
    setTestResult(r => ({ ...r, [id]: { ok: false, msg: 'Testing…' } }));
    try {
      const r = await api.dbConnections.test(id);
      setTestResult(prev => ({ ...prev, [id]: { ok: r.ok, msg: r.ok ? 'Connected!' : r.error } }));
    } catch (e) {
      setTestResult(prev => ({ ...prev, [id]: { ok: false, msg: (e as Error).message } }));
    }
  };

  const deleteConn = async (id: number) => {
    if (!confirm('Delete this database connection? This also removes all its metrics history.')) return;
    await api.dbConnections.delete(id);
    reload();
  };

  const changePassword = async () => {
    if (pwForm.next !== pwForm.confirm) { setPwMsg('Passwords do not match.'); return; }
    if (pwForm.next.length < 8) { setPwMsg('Minimum 8 characters.'); return; }
    try {
      await api.auth.changePassword(pwForm.current, pwForm.next);
      setPwMsg('Password changed successfully.');
      setPwForm({ current: '', next: '', confirm: '' });
    } catch (e) {
      setPwMsg((e as Error).message);
    }
  };

  return (
    <Layout title="Settings" subtitle="Databases, users, and account">
      {/* Database Connections */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-200">Database Connections</h3>
          {isAdmin && (
            <button onClick={openCreate}
              className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
              + Add Connection
            </button>
          )}
        </div>

        {showConnForm && isAdmin && (
          <div className="bg-gray-800/60 rounded-xl p-4 space-y-3 border border-gray-700">
            <h4 className="text-xs font-semibold text-gray-300">{editId ? 'Edit Connection' : 'New Connection'}</h4>
            {connError && <p className="text-xs text-red-400">{connError}</p>}

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Display Name', key: 'name', type: 'text', placeholder: 'Production' },
                { label: 'Host', key: 'host', type: 'text', placeholder: 'db.example.com' },
                { label: 'Port', key: 'port', type: 'number', placeholder: '5432' },
                { label: 'Database', key: 'database', type: 'text', placeholder: 'postgres' },
                { label: 'Username', key: 'username', type: 'text', placeholder: 'pganalyze_ro' },
                { label: editId ? 'Password (leave blank to keep)' : 'Password', key: 'password', type: 'password', placeholder: '••••••••' },
              ].map(f => (
                <div key={f.key} className="space-y-1">
                  <label className="text-xs text-gray-400">{f.label}</label>
                  <input
                    type={f.type}
                    value={(editConn as Record<string, unknown>)[f.key] as string ?? ''}
                    onChange={e => setEditConn(c => ({ ...c, [f.key]: f.type === 'number' ? parseInt(e.target.value) : e.target.value }))}
                    placeholder={f.placeholder}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                <input type="checkbox" checked={!!editConn.ssl} onChange={e => setEditConn(c => ({ ...c, ssl: e.target.checked }))} className="accent-blue-600" />
                SSL
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">Color:</span>
                {COLORS.map(col => (
                  <button key={col} onClick={() => setEditConn(c => ({ ...c, color: col }))}
                    style={{ background: col }}
                    className={`w-5 h-5 rounded-full transition-all ${editConn.color === col ? 'ring-2 ring-white ring-offset-1 ring-offset-gray-800' : ''}`} />
                ))}
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowConnForm(false)} className="px-4 py-1.5 text-sm text-gray-400 hover:text-gray-200">Cancel</button>
              <button onClick={saveConn} disabled={connSaving}
                className="px-4 py-1.5 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50">
                {connSaving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        )}

        {connections.length === 0 ? (
          <p className="text-sm text-gray-500 py-4 text-center">No connections. Add one above.</p>
        ) : (
          <div className="space-y-2">
            {connections.map(c => (
              <div key={c.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl bg-gray-800/40 border ${activeConn?.id === c.id ? 'border-blue-800' : 'border-gray-800'}`}>
                <span className="w-3 h-3 rounded-full shrink-0" style={{ background: c.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-200">{c.name}</p>
                  <p className="mono text-xs text-gray-500">{c.username}@{c.host}:{c.port}/{c.database}</p>
                  {c.last_error && <p className="text-xs text-red-400 truncate">✗ {c.last_error}</p>}
                  {!c.last_error && c.last_ok && <p className="text-xs text-green-500">✓ Last OK: {new Date(c.last_ok).toLocaleString()}</p>}
                </div>

                {testResult[c.id] && (
                  <span className={`text-xs mono ${testResult[c.id].ok ? 'text-green-400' : 'text-red-400'}`}>
                    {testResult[c.id].msg}
                  </span>
                )}

                <div className="flex gap-1 shrink-0">
                  <button onClick={() => testConn(c.id)} className="text-xs px-2.5 py-1 border border-gray-700 rounded-lg text-gray-400 hover:text-gray-200 transition-colors">Test</button>
                  {isAdmin && (
                    <>
                      <button onClick={() => openEdit(c)} className="text-xs px-2.5 py-1 border border-gray-700 rounded-lg text-gray-400 hover:text-gray-200 transition-colors">Edit</button>
                      <button onClick={() => deleteConn(c.id)} className="text-xs px-2.5 py-1 border border-red-900 rounded-lg text-red-500 hover:text-red-400 transition-colors">Delete</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Change password */}
      <div className="card space-y-4">
        <h3 className="text-sm font-semibold text-gray-200">Change Password</h3>
        {pwMsg && <p className={`text-sm ${pwMsg.includes('success') ? 'text-green-400' : 'text-red-400'}`}>{pwMsg}</p>}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Current Password', key: 'current' },
            { label: 'New Password (min 8)', key: 'next' },
            { label: 'Confirm New', key: 'confirm' },
          ].map(f => (
            <div key={f.key} className="space-y-1">
              <label className="text-xs text-gray-400">{f.label}</label>
              <input type="password" value={(pwForm as Record<string, string>)[f.key]}
                onChange={e => setPwForm(p => ({ ...p, [f.key]: e.target.value }))}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500" />
            </div>
          ))}
        </div>
        <button onClick={changePassword}
          className="px-4 py-1.5 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
          Change Password
        </button>
      </div>

      {/* User management (admin only) */}
      {isAdmin && (
        <div className="card space-y-4">
          <h3 className="text-sm font-semibold text-gray-200">Users</h3>
          {users.data && users.data.length > 0 ? (
            <table className="table-base">
              <thead><tr><th>Email</th><th>Role</th><th>Created</th></tr></thead>
              <tbody>
                {users.data.map((u, i) => (
                  <tr key={i}>
                    <td className="mono text-xs">{u.email}</td>
                    <td><span className={u.role === 'admin' ? 'badge-blue' : 'badge-gray'}>{u.role}</span></td>
                    <td className="mono text-xs text-gray-500">{new Date(u.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-gray-500">Loading…</p>}
        </div>
      )}
    </Layout>
  );
}
