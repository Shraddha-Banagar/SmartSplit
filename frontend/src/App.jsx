import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import Dashboard from './pages/Dashboard';
import GroupsPage from './pages/GroupsPage';
import GroupDetails from './pages/GroupDetails';
import ActivityPage from './pages/ActivityPage';
import ProfilePage from './pages/ProfilePage';
import Layout from './components/Layout';
import SettingsPanel from './components/SettingsPanel';
import { useState } from 'react';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted dark:text-darkmuted">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AppShell({ children }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <Layout onOpenSettings={() => setSettingsOpen(true)}>
      {children}
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </Layout>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-surfaceAlt dark:bg-darkbg text-muted">Loading...</div>;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />
      <Route path="/" element={<Protected><AppShell><Dashboard /></AppShell></Protected>} />
      <Route path="/groups" element={<Protected><AppShell><GroupsPage /></AppShell></Protected>} />
      <Route path="/groups/:id" element={<Protected><AppShell><GroupDetails /></AppShell></Protected>} />
      <Route path="/activity" element={<Protected><AppShell><ActivityPage /></AppShell></Protected>} />
      <Route path="/profile" element={<Protected><AppShell><ProfilePage /></AppShell></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
