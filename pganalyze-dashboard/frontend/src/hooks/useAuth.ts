import { useState, useEffect, createContext, useContext } from 'react';
import { api } from '../api/client';

interface User { userId: number; email: string; role: string; }

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthCtx>({
  user: null, loading: true,
  login: async () => { },
  logout: () => { },
});

export function useAuth() { return useContext(AuthContext); }

export function useAuthProvider(): AuthCtx {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { setLoading(false); return; }
    api.auth.me()
      .then(r => setUser(r.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const { token, user: u } = await api.auth.login(email, password);
    localStorage.setItem('token', token);
    setUser({ userId: u.id, email: u.email, role: u.role });
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return { user, loading, login, logout };
}
