import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutGrid, Users, Receipt, PieChart, Bell, Settings, LogOut, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import { useEffect, useState } from 'react';
import api from '../services/api';

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/groups', label: 'Groups', icon: Users },
  { to: '/activity', label: 'Activity', icon: Receipt },
];

export default function Layout({ children, onOpenSettings }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try { const { data } = await api.get('/api/auth/notifications'); if (mounted) setUnread(data.filter(n => !n.is_read).length); } catch {}
    };
    load();
    const t = setInterval(load, 30000);
    return () => { mounted = false; clearInterval(t); };
  }, []);

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="min-h-screen bg-surfaceAlt dark:bg-darkbg flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r border-border bg-white dark:bg-darkcard dark:border-darkborder sticky top-0 h-screen">
        <div className="px-6 py-6 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white">
            <Wallet size={18} />
          </div>
          <span className="text-xl font-bold tracking-tight text-ink dark:text-white">SmartSplit</span>
        </div>
        <nav className="flex-1 px-3 py-2 space-y-1">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-primary/8 text-primary dark:bg-primary/20 dark:text-soft' : 'text-muted hover:text-ink hover:bg-surfaceAlt dark:text-darkmuted dark:hover:text-white dark:hover:bg-[#2a2935]'}`}>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="px-3 py-4 border-t border-border dark:border-darkborder space-y-1">
          <button onClick={onOpenSettings} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted hover:text-ink hover:bg-surfaceAlt dark:text-darkmuted dark:hover:text-white dark:hover:bg-[#2a2935]">
            <Settings size={18} /> Settings
          </button>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted hover:text-red-600 hover:bg-red-50 dark:text-darkmuted dark:hover:text-red-400 dark:hover:bg-red-950/30">
            <LogOut size={18} /> Log out
          </button>
        </div>
        <div className="px-4 py-4 border-t border-border dark:border-darkborder flex items-center gap-3">
          <Avatar name={user?.name} color={user?.avatar_color} size={36} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink dark:text-gray-100 truncate">{user?.name}</p>
            <p className="text-xs text-muted dark:text-darkmuted truncate">{user?.email}</p>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-surfaceAlt/80 dark:bg-darkbg/80 backdrop-blur border-b border-border/70 dark:border-darkborder h-16 flex items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-3 md:hidden">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white"><Wallet size={16} /></div>
            <span className="text-lg font-bold text-ink dark:text-white">SmartSplit</span>
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/activity')} className="relative btn-ghost !px-2.5" title="Notifications">
              <Bell size={19} />
              {unread > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-soft ring-2 ring-surfaceAlt dark:ring-darkbg" />}
            </button>
            <button onClick={onOpenSettings} className="btn-ghost !px-2.5" title="Settings">
              <Settings size={19} />
            </button>
            <div className="md:hidden ml-1">
              <Avatar name={user?.name} color={user?.avatar_color} size={32} />
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 md:px-8 py-6 md:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Mobile bottom nav */}
        <nav className="md:hidden sticky bottom-0 bg-white dark:bg-darkcard border-t border-border dark:border-darkborder px-2 py-2 flex justify-around">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium ${isActive ? 'text-primary dark:text-soft' : 'text-muted dark:text-darkmuted'}`}>
              <Icon size={20} />{label}
            </NavLink>
          ))}
          <button onClick={onOpenSettings} className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium text-muted dark:text-darkmuted">
            <Settings size={20} />Settings
          </button>
        </nav>
      </div>
    </div>
  );
}
