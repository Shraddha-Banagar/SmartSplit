import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { formatMoney } from '../utils/format';
import { Users, TrendingUp, TrendingDown, ArrowRight, Plus, Receipt } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { CURRENCIES } from '../utils/format';

export default function Dashboard() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', currency: 'INR' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try { const { data } = await api.get('/api/groups'); setGroups(data); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const totals = groups.reduce((acc, g) => {
    if (g.my_balance > 0) acc.owed += g.my_balance;
    if (g.my_balance < 0) acc.owe += Math.abs(g.my_balance);
    return acc;
  }, { owed: 0, owe: 0 });

  const create = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      await api.post('/api/groups', form);
      setShowCreate(false); setForm({ name: '', description: '', currency: 'INR' });
      load();
    } catch (err) { setError(err.response?.data?.detail || 'Could not create group'); }
    finally { setSaving(false); }
  };

  const defaultCurrency = groups[0]?.currency || 'INR';

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink dark:text-gray-100 tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted dark:text-darkmuted mt-1">Your shared expenses at a glance.</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary"><Plus size={16} /> New group</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted dark:text-darkmuted">You are owed</span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center dark:bg-emerald-950/40 dark:text-emerald-400"><TrendingUp size={18} /></div>
          </div>
          <p className="text-2xl font-semibold text-ink dark:text-gray-100">{formatMoney(totals.owed, defaultCurrency)}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted dark:text-darkmuted">You owe</span>
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center dark:bg-rose-950/40 dark:text-rose-400"><TrendingDown size={18} /></div>
          </div>
          <p className="text-2xl font-semibold text-ink dark:text-gray-100">{formatMoney(totals.owe, defaultCurrency)}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted dark:text-darkmuted">Active groups</span>
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center dark:bg-primary/20 dark:text-soft"><Users size={18} /></div>
          </div>
          <p className="text-2xl font-semibold text-ink dark:text-gray-100">{groups.filter(g=>!g.is_archived).length}</p>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-ink dark:text-gray-100">Your groups</h2>
          <Link to="/groups" className="text-sm text-primary dark:text-soft font-medium hover:underline inline-flex items-center gap-1">View all <ArrowRight size={14} /></Link>
        </div>
        {loading ? (
          <div className="card p-10 text-center text-sm text-muted dark:text-darkmuted">Loading...</div>
        ) : groups.length === 0 ? (
          <div className="card">
            <EmptyState icon={Users} title="No groups yet" subtitle="Create a group to start tracking shared expenses." action={<button onClick={()=>setShowCreate(true)} className="btn-primary"><Plus size={16}/>Create group</button>} />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {groups.slice(0, 6).map(g => (
              <Link key={g.id} to={`/groups/${g.id}`} className="card p-5 hover:border-primary/30 hover:shadow-md transition-all block">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-ink dark:text-gray-100 truncate">{g.name}</h3>
                      {g.is_archived && <span className="chip bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">Archived</span>}
                    </div>
                    <p className="text-xs text-muted dark:text-darkmuted mt-1">{g.members?.length || 0} members · {g.currency}</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-primary/8 text-primary flex items-center justify-center shrink-0 dark:bg-primary/20 dark:text-soft">
                    <Receipt size={18} />
                  </div>
                </div>
                <div className="mt-5 pt-4 border-t border-border dark:border-darkborder flex items-center justify-between">
                  <span className="text-xs text-muted dark:text-darkmuted">Your balance</span>
                  <span className={`text-sm font-semibold ${g.my_balance > 0 ? 'text-emerald-600 dark:text-emerald-400' : g.my_balance < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-muted dark:text-darkmuted'}`}>
                    {g.my_balance > 0 ? '+' : ''}{formatMoney(g.my_balance, g.currency)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create a group">
        {error && <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
        <form onSubmit={create} className="space-y-4">
          <div>
            <label className="label">Group name</label>
            <input className="input" value={form.name} onChange={e=>setForm({...form, name:e.target.value})} placeholder="e.g. Goa Trip" required autoFocus />
          </div>
          <div>
            <label className="label">Description <span className="text-muted font-normal">(optional)</span></label>
            <input className="input" value={form.description} onChange={e=>setForm({...form, description:e.target.value})} placeholder="What's this group for?" />
          </div>
          <div>
            <label className="label">Currency</label>
            <select className="input" value={form.currency} onChange={e=>setForm({...form, currency:e.target.value})}>
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={()=>setShowCreate(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create group'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
