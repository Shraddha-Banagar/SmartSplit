import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Moon, Sun, LogOut, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function SettingsPanel({ open, onClose }) {
  const { theme, toggle } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-[#1F1D2B]/25" onClick={onClose} />
      <div className="absolute top-16 right-4 md:right-8 w-80 card p-4 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-ink dark:text-gray-100">Settings</h3>
          <button onClick={onClose} className="text-muted hover:text-ink dark:hover:text-white">×</button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-ink dark:text-gray-100">Appearance</p>
              <p className="text-xs text-muted dark:text-darkmuted">{theme === 'dark' ? 'Dark' : 'Light'} theme</p>
            </div>
            <button onClick={toggle}
              className="w-10 h-10 rounded-lg border border-border dark:border-darkborder flex items-center justify-center text-muted hover:text-primary hover:border-primary/40 dark:text-darkmuted dark:hover:text-soft transition-colors"
              title="Toggle theme">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>

          <div className="border-t border-border dark:border-darkborder pt-3">
            <p className="text-xs text-muted dark:text-darkmuted mb-2">Signed in as</p>
            <p className="text-sm font-medium text-ink dark:text-gray-100 truncate">{user?.name}</p>
            <p className="text-xs text-muted dark:text-darkmuted truncate">{user?.email}</p>
          </div>

          <button onClick={() => { onClose(); navigate('/profile'); }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm text-ink hover:bg-surfaceAlt dark:text-gray-200 dark:hover:bg-[#2a2935] transition-colors border border-border dark:border-darkborder">
            <User size={16} /> Profile & settings
          </button>

          <button onClick={() => { logout(); window.location.href = '/login'; }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 transition-colors">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
