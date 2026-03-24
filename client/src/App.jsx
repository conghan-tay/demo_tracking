import { Link, Navigate, Route, Routes } from 'react-router-dom';
import TrackerPage from './pages/TrackerPage';
import ViewerPage from './pages/ViewerPage';
import ExternalPage from './pages/ExternalPage';

export default function App() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>WayMe Live Tracking</h1>
        <nav>
          <Link to="/track">Track</Link>
          <Link to="/view/demo">Viewer</Link>
          <Link to="/external">External</Link>
        </nav>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<Navigate to="/track" replace />} />
          <Route path="/track" element={<TrackerPage />} />
          <Route path="/view/:sessionId" element={<ViewerPage />} />
          <Route path="/external" element={<ExternalPage />} />
        </Routes>
      </main>
    </div>
  );
}
