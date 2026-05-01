import { createContext, useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthContext, useAuthProvider } from './hooks/useAuth';
import { ConnectionContext, useConnectionProvider } from './hooks/useConnection';
import { Login } from './pages/Login';
import { Overview } from './pages/Overview';
import { Queries } from './pages/Queries';
import { Indexes } from './pages/Indexes';
import { Tables } from './pages/Tables';
import { Vacuum } from './pages/Vacuum';
import { Connections } from './pages/Connections';
import { Explain } from './pages/Explain';
import { Metrics } from './pages/Metrics';
import { Alerts } from './pages/Alerts';
import { Settings } from './pages/Settings';
import { Comparison } from './pages/Comparison';
import { IndexAdvisor } from './pages/IndexAdvisor';

function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useContext(AuthContext);
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AppProviders() {
  const auth = useAuthProvider();
  const conn = useConnectionProvider();

  return (
    <AuthContext.Provider value={auth}>
      <ConnectionContext.Provider value={conn}>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={auth.user ? <Navigate to="/" replace /> : <Login />} />
            <Route path="/*" element={
              <AuthGate>
                <Routes>
                  <Route path="/" element={<Overview />} />
                  <Route path="/queries" element={<Queries />} />
                  <Route path="/connections" element={<Connections />} />
                  <Route path="/indexes" element={<Indexes />} />
                  <Route path="/tables" element={<Tables />} />
                  <Route path="/vacuum" element={<Vacuum />} />
                  <Route path="/explain" element={<Explain />} />
                  <Route path="/metrics" element={<Metrics />} />
                  <Route path="/alerts" element={<Alerts />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/compare" element={<Comparison />} />
                  <Route path="/index-advisor" element={<IndexAdvisor />} />
                </Routes>
              </AuthGate>
            } />
          </Routes>
        </BrowserRouter>
      </ConnectionContext.Provider>
    </AuthContext.Provider>
  );
}

export default AppProviders;
