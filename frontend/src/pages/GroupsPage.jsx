import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { formatMoney, CURRENCIES } from '../utils/format';
import { Users, Plus, Search, Link2, Archive } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';

export default function GroupsPage() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', currency: 'INR' });
  const [inviteCode, setInviteCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  const load = async () => {
    setLoading(true);
    try { const { data } = await api.get('/api/groups'); setGroups(data); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      await api.post('/api/groups', form);
      setShowCreate(false); setForm({ name: '', description: '', currency: 'INR' }); load();
    } catch (err) { setError(err.response?.data?.detail || 'Could not create group'); }
    finally { setSaving(false); }
  };

  const join = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      const { data } = await api.post('/api/groups/join', { invite_code: inviteCode });
      setShowJoin(false); setInviteCode(''); load();
      window.location.href = `/groups/${data.id}`;
    } catch (err) { setError(err.response?.data?.detail || 'Could not join group'); }
    finally { setSaving(false); }
  };

  const filtered = groups.filter(g => g.name.toLowerCase().includes(q.toLowerCase()));
  const active = filtered.filter(g => !g.is_archived);
  const archived = filtered.filter(g => g.is_archived);

  const GroupCard = ({ g }) => (
    <Link to={`/groups/${g.id}`} className="card p-5 hover:border-primary/30 hover:shadow-md transition-all block">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-ink dark:text-gray-100 truncate">{g.name}</h3>
            {g.is_archived && <span className="chip bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">Archived</span>}
          </div>
          {g.description && <p className="text-sm text-muted dark:text-darkmuted mt-1 truncate">{g.description}</p>}
          <p className="text-xs text-muted dark:text-darkmuted mt-2">{g.members?.length || 0} members · {g.currency}</p>
        </div>
      </div>
      <div className="mt-5 pt-4 border-t border-border dark:border-darkborder flex items-center justify-between">
        <span className="text-xs text-muted dark:text-darkmuted">Your balance</span>
        <span className={`text-sm font-semibold ${g.my_balance > 0 ? 'text-emerald-600 dark:text-emerald-400' : g.my_balance < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-muted dark:text-darkmuted'}`}>
          {g.my_balance > 0 ? '+' : ''}{formatMoney(g.my_balance, g.currency)}
        </span>
      </div>
    </Link>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold text-ink dark:text-gray-100 tracking-tight">Groups</h1>
          <p className="text-sm text-muted dark:text-darkmuted mt-1">Manage shared expense groups.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setError(''); setShowJoin(true); }} className="btn-secondary"><Link2 size={16} /> Join with code</button>
          <button onClick={() => { setError(''); setShowCreate(true); }} className="btn-primary"><Plus size={16} /> New group</button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input !pl-9" placeholder="Search groups..." value={q} onChange={e=>setQ(e.target.value)} />
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-muted dark:text-darkmuted">Loading...</div>
      ) : groups.length === 0 ? (
        <div className="card"><EmptyState icon={Users} title="No groups yet" subtitle="Create a group or join one with an invite code." /></div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {active.map(g => <GroupCard key={g.id} g={g} />)}
          </div>
          {archived.length > 0 && (
            <div className="pt-2">
              <div className="flex items-center gap-2 mb-3 text-muted dark:text-darkmuted">
                <Archive size={16} /><span className="text-sm font-medium">Archived</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 opacity-80">
                {archived.map(g => <GroupCard key={g.id} g={g} />)}
              </div>
            </div>
          )}
        </>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create a group">
        {error && <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
        <form onSubmit={create} className="space-y-4">
          <div><label className="label">Group name</label><input className="input" value={form.name} onChange={e=>setForm({...form, name:e.target.value})} required autoFocus /></div>
          <div><label className="label">Description <span className="text-muted font-normal">(optional)</span></label><input className="input" value={form.description} onChange={e=>setForm({...form, description:e.target.value})} /></div>
          <div><label className="label">Currency</label>
            <select className="input" value={form.currency} onChange={e=>setForm({...form, currency:e.target.value})}>{CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}</select>
          </div>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={()=>setShowCreate(false)} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create group'}</button></div>
        </form>
      </Modal>

      <Modal open={showJoin} onClose={() => setShowJoin(false)} title="Join a group">
        {error && <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
        <form onSubmit={join} className="space-y-4">
          <div><label className="label">Invite code</label><input className="input" value={inviteCode} onChange={e=>setInviteCode(e.target.value.toUpperCase())} placeholder="e.g. AB12CD34" required autoFocus /></div>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={()=>setShowJoin(false)} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Joining...' : 'Join group'}</button></div>
        </form>
      </Modal>
    </div>
  );
}
