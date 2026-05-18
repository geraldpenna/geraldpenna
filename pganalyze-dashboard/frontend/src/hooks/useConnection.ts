import { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { api, DbConnectionRow } from '../api/client';

interface ConnectionCtx {
  connections: DbConnectionRow[];
  activeConn: DbConnectionRow | null;
  setActiveConn: (c: DbConnectionRow) => void;
  reload: () => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const ConnectionContext = createContext<ConnectionCtx>({
  connections: [], activeConn: null,
  setActiveConn: () => { },
  reload: () => { },
});

export function useConnection() { return useContext(ConnectionContext); }

export function useConnectionProvider(): ConnectionCtx {
  const [connections, setConnections] = useState<DbConnectionRow[]>([]);
  const [activeConn, setActiveConnState] = useState<DbConnectionRow | null>(null);

  const load = useCallback(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    api.dbConnections.list().then(rows => {
      setConnections(rows);
      setActiveConnState(prev => {
        if (prev) {
          const updated = rows.find(r => r.id === prev.id);
          return updated ?? rows[0] ?? null;
        }
        const stored = localStorage.getItem('activeConnId');
        const found = stored ? rows.find(r => r.id === parseInt(stored)) : null;
        return found ?? rows[0] ?? null;
      });
    }).catch(() => null);
  }, []);

  useEffect(() => { load(); }, [load]);

  const setActiveConn = (c: DbConnectionRow) => {
    setActiveConnState(c);
    localStorage.setItem('activeConnId', String(c.id));
  };

  return { connections, activeConn, setActiveConn, reload: load };
}
