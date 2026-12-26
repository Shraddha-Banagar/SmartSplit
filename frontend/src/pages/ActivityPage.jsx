import { useEffect, useState } from 'react';
import api from '../services/api';
import { formatDate } from '../utils/format';
import { Bell, CheckCheck } from 'lucide-react';
import EmptyState from '../components/EmptyState';

export default function ActivityPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/auth/notifications');
      setItems(data);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const markAll = async () => {
    await api.post('/api/auth/notifications/read-all');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink dark:text-gray-100 tracking-tight">Activity</h1>
          <p className="text-sm text-muted dark:text-darkmuted mt-1">Notifications and recent updates.</p>
        </div>
        {items.some(n => !n.is_read) && (
          <button onClick={markAll} className="btn-secondary"><CheckCheck size={16} /> Mark all read</button>
        )}
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-muted dark:text-darkmuted">Loading...</div>
      ) : items.length === 0 ? (
        <div className="card"><EmptyState icon={Bell} title="No activity yet" subtitle="Updates about expenses, settlements, and groups will appear here." /></div>
      ) : (
        <div className="card divide-y divide-border dark:divide-darkborder">
          {items.map(n => (
            <div key={n.id} className="px-5 py-4 flex items-start gap-3">
              <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.is_read ? 'bg-transparent' : 'bg-highlight'}`} />
              <div className="min-w-0 flex-1">
                <p className={`text-sm ${n.is_read ? 'text-muted dark:text-darkmuted' : 'text-ink dark:text-gray-100'}`}>{n.message}</p>
                <p className="text-xs text-muted dark:text-darkmuted mt-1">{formatDate(n.created_at?.slice(0,10))} · {n.type.replace('_',' ')}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
