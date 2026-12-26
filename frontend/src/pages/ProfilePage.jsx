import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../services/api';
import Avatar from '../components/Avatar';
import { Moon, Sun } from 'lucide-react';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { theme, toggle } = useTheme();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setMsg(''); setError('');
    try {
      await api.patch('/api/auth/me', { name });
      await refreshUser();
      setMsg('Profile updated.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not update profile');
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold text-ink dark:text-gray-100 tracking-tight">Profile & Settings</h1>
        <p className="text-sm text-muted dark:text-darkmuted mt-1">Manage your account and preferences.</p>
      </div>

      <div className="card p-6">
        <div className="flex items-center gap-4 mb-6">
          <Avatar name={user?.name} color={user?.avatar_color} size={52} />
          <div>
            <p className="font-semibold text-ink dark:text-gray-100">{user?.name}</p>
            <p className="text-sm text-muted dark:text-darkmuted">{user?.email}</p>
          </div>
        </div>
        {msg && <div className="mb-4 px-3 py-2 rounded-lg bg-emerald-50 text-emerald-700 text-sm border border-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/40">{msg}</div>}
        {error && <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className="label">Name</label>
            <input className="input" value={name} onChange={e=>setName(e.target.value)} required />
          </div>
          <div>
            <label className="label">Email</label>
            <input className="input" value={user?.email || ''} disabled />
            <p className="text-xs text-muted dark:text-darkmuted mt-1.5">Email is used for sign-in and group invitations.</p>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</button>
          </div>
        </form>
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium text-ink dark:text-gray-100">Appearance</p>
            <p className="text-sm text-muted dark:text-darkmuted mt-1">Choose light or dark theme.</p>
          </div>
          <button onClick={toggle} className="btn-secondary">
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </div>

      <div className="card p-6">
        <p className="font-medium text-ink dark:text-gray-100">Notifications</p>
        <p className="text-sm text-muted dark:text-darkmuted mt-1">In-app notifications are enabled for new expenses, edits, settlements, and group invites. Push notifications can be added later via FCM.</p>
      </div>
    </div>
  );
}
