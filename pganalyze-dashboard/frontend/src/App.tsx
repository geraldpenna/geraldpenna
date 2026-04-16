import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Overview } from './pages/Overview';
import { Queries } from './pages/Queries';
import { Indexes } from './pages/Indexes';
import { Tables } from './pages/Tables';
import { Vacuum } from './pages/Vacuum';
import { Connections } from './pages/Connections';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/queries" element={<Queries />} />
        <Route path="/indexes" element={<Indexes />} />
        <Route path="/tables" element={<Tables />} />
        <Route path="/vacuum" element={<Vacuum />} />
        <Route path="/connections" element={<Connections />} />
      </Routes>
    </BrowserRouter>
  );
}
