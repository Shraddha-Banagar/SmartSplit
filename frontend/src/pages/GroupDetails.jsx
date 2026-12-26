import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import { formatMoney, formatDate, CATEGORIES, categoryLabel } from '../utils/format';
import {
  Plus, Receipt, Users, ArrowRightLeft, BarChart3, Activity, Settings, Copy, Archive,
  Trash2, Pencil, ScanLine, Download, CheckCircle2, X, AlertTriangle, Upload
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line } from 'recharts';

const PALETTE = ['#403D88', '#8B639B', '#AF719D', '#F8B2B2', '#6B8FBD', '#5B8A72', '#D4A373', '#8A8D93'];
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function GroupSettingsMenu({ group, isAdmin, onClose, onChanged }) {
  const copyInvite = async () => { try { await navigator.clipboard.writeText(group.invite_code); } catch { window.prompt('Invite code:', group.invite_code); } onClose(); };
  const toggleArchive = async () => { await api.patch(`/api/groups/${group.id}`, { is_archived: !group.is_archived }); onChanged(); onClose(); };
  const changeCurrency = async () => {
    const next = window.prompt('Enter 3-letter currency code (e.g. INR, USD):', group.currency);
    if (!next) return;
    await api.patch(`/api/groups/${group.id}`, { currency: next.toUpperCase().slice(0, 3) });
    onChanged(); onClose();
  };
  const exportFile = async (fmt) => {
    const res = await api.get(`/api/groups/${group.id}/reports/export?format=${fmt}`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a'); a.href = url; a.download = `smartsplit_${group.name.replace(/\s+/g, '_')}.${fmt}`; a.click();
    window.URL.revokeObjectURL(url); onClose();
  };
  return (
    <div className="absolute right-0 top-11 w-56 card p-2 shadow-lg z-20">
      <button onClick={copyInvite} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink dark:text-gray-200 hover:bg-surfaceAlt dark:hover:bg-[#2a2935]"><Copy size={15} />Copy invite code</button>
      {isAdmin && <button onClick={changeCurrency} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink dark:text-gray-200 hover:bg-surfaceAlt dark:hover:bg-[#2a2935]"><Settings size={15} />Change currency</button>}
      <button onClick={() => exportFile('csv')} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink dark:text-gray-200 hover:bg-surfaceAlt dark:hover:bg-[#2a2935]"><Download size={15} />Export CSV</button>
      <button onClick={() => exportFile('pdf')} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink dark:text-gray-200 hover:bg-surfaceAlt dark:hover:bg-[#2a2935]"><Download size={15} />Export PDF</button>
      {isAdmin && <button onClick={toggleArchive} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink dark:text-gray-200 hover:bg-surfaceAlt dark:hover:bg-[#2a2935]"><Archive size={15} />{group.is_archived ? 'Unarchive group' : 'Archive group'}</button>}
      <div className="px-3 py-2 border-t border-border dark:border-darkborder mt-1">
        <p className="text-[11px] text-muted dark:text-darkmuted">Invite code</p>
        <p className="text-sm font-mono text-ink dark:text-gray-100 tracking-wide">{group.invite_code}</p>
      </div>
    </div>
  );
}

function BalancesTab({ group, balances, settlements, currentUser, onRefresh, onSettle }) {
  const myBal = balances?.balances?.find(b => b.user_id === currentUser?.id)?.net || 0;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="text-sm text-muted dark:text-darkmuted">Your net balance</p>
          <p className={`text-2xl font-semibold mt-2 ${myBal > 0 ? 'text-emerald-600 dark:text-emerald-400' : myBal < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-ink dark:text-gray-100'}`}>{myBal > 0 ? '+' : ''}{formatMoney(myBal, group.currency)}</p>
          <p className="text-xs text-muted dark:text-darkmuted mt-1">{myBal > 0 ? 'You should receive' : myBal < 0 ? 'You owe overall' : 'All settled up'}</p>
        </div>
        <div className="card p-5 md:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium text-ink dark:text-gray-100">Suggested settlements</p>
            <button onClick={onSettle} className="btn-primary !py-1.5 !px-3 text-xs"><CheckCircle2 size={14} />Record payment</button>
          </div>
          {balances?.suggested_transfers?.length ? (
            <div className="space-y-2">
              {balances.suggested_transfers.map((t, i) => (
                <div key={i} className="flex items-center justify-between gap-3 py-2 border-b border-border/60 dark:border-darkborder last:border-0">
                  <div className="flex items-center gap-2 text-sm min-w-0">
                    <span className="font-medium text-ink dark:text-gray-100 truncate">{t.from_user_name}</span>
                    <ArrowRightLeft size={14} className="text-muted shrink-0" />
                    <span className="font-medium text-ink dark:text-gray-100 truncate">{t.to_user_name}</span>
                  </div>
                  <span className="text-sm font-semibold text-primary dark:text-soft shrink-0">{formatMoney(t.amount, group.currency)}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-muted dark:text-darkmuted">Everyone is settled up.</p>}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-ink dark:text-gray-100 mb-4">Member balances</h3>
          <div className="space-y-3">
            {balances?.balances?.map(b => (
              <div key={b.user_id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0"><Avatar name={b.name} color={b.avatar_color} size={32} /><span className="text-sm text-ink dark:text-gray-100 truncate">{b.name}{b.user_id === currentUser?.id ? ' (you)' : ''}</span></div>
                <span className={`text-sm font-medium ${b.net > 0 ? 'text-emerald-600 dark:text-emerald-400' : b.net < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-muted dark:text-darkmuted'}`}>{b.net > 0 ? 'gets back ' : b.net < 0 ? 'owes ' : ''}{formatMoney(Math.abs(b.net), group.currency)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-ink dark:text-gray-100 mb-4">Settlement history</h3>
          {settlements.length === 0 ? <p className="text-sm text-muted dark:text-darkmuted">No settlements recorded yet.</p> : (
            <div className="space-y-3 max-h-80 overflow-auto pr-1">
              {settlements.map(s => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-2 border-b border-border/60 dark:border-darkborder last:border-0">
                  <div className="min-w-0"><p className="text-sm text-ink dark:text-gray-100 truncate"><span className="font-medium">{s.from_user_name}</span> paid <span className="font-medium">{s.to_user_name}</span></p><p className="text-xs text-muted dark:text-darkmuted mt-0.5">{formatDate(s.settled_at)}{s.note ? ` · ${s.note}` : ''}</p></div>
                  <div className="flex items-center gap-2 shrink-0"><span className="text-sm font-semibold text-ink dark:text-gray-100">{formatMoney(s.amount, s.currency)}</span><button onClick={async () => { if (!confirm('Delete this settlement record?')) return; await api.delete(`/api/settlements/${s.id}`); onRefresh(); }} className="text-muted hover:text-red-600 dark:hover:text-red-400"><Trash2 size={14} /></button></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MembersTab({ group, isAdmin, onAdd, onRefresh }) {
  const remove = async (userId) => { if (!confirm('Remove this member? Their expense history will be preserved.')) return; await api.delete(`/api/groups/${group.id}/members/${userId}`); onRefresh(); };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><p className="text-sm text-muted dark:text-darkmuted">{group.members?.length || 0} members</p>{isAdmin && <button onClick={onAdd} className="btn-primary !py-2"><Plus size={16} />Add member</button>}</div>
      <div className="card divide-y divide-border dark:divide-darkborder">
        {group.members?.map(m => (
          <div key={m.user_id} className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0"><Avatar name={m.name} color={m.avatar_color} size={38} /><div className="min-w-0"><p className="text-sm font-medium text-ink dark:text-gray-100 truncate">{m.name}</p><p className="text-xs text-muted dark:text-darkmuted truncate">{m.email}</p></div></div>
            <div className="flex items-center gap-3">
              <span className={`chip ${(m.role === 'admin' || m.role === 'owner') ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-soft' : 'bg-surfaceAlt text-muted dark:bg-[#2a2935] dark:text-darkmuted'}`}>{m.role === 'owner' ? 'admin' : m.role}</span>
              {isAdmin && m.role !== 'admin' && m.role !== 'owner' && m.user_id !== group.created_by && <button onClick={() => remove(m.user_id)} className="btn-ghost !px-2 hover:!text-red-600" title="Remove"><X size={16} /></button>}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted dark:text-darkmuted">Members must have a SmartSplit account. Use the invite code from settings to let others join.</p>
    </div>
  );
}

function ReportsTab({ group, report }) {
  if (!report) return <div className="card p-10 text-center text-sm text-muted dark:text-darkmuted">Loading report...</div>;
  const catData = report.by_category || [];
  const monthData = report.by_month || [];
  const memberData = report.by_member || [];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5"><p className="text-sm text-muted dark:text-darkmuted">Total spent</p><p className="text-2xl font-semibold text-ink dark:text-gray-100 mt-2">{formatMoney(report.total_spent, group.currency)}</p></div>
        <div className="card p-5"><p className="text-sm text-muted dark:text-darkmuted">Expenses</p><p className="text-2xl font-semibold text-ink dark:text-gray-100 mt-2">{report.expense_count}</p></div>
        <div className="card p-5"><p className="text-sm text-muted dark:text-darkmuted">Categories</p><p className="text-2xl font-semibold text-ink dark:text-gray-100 mt-2">{catData.length}</p></div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-ink dark:text-gray-100 mb-4">By category</h3>
          {catData.length === 0 ? <p className="text-sm text-muted dark:text-darkmuted">No data yet.</p> : (<div className="h-64"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={catData} dataKey="amount" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>{catData.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie><Tooltip formatter={(v) => formatMoney(v, group.currency)} /></PieChart></ResponsiveContainer></div>)}
          <div className="mt-3 space-y-1.5">{catData.map((c, i) => (<div key={c.name} className="flex items-center justify-between text-sm"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} /><span className="text-muted dark:text-darkmuted">{categoryLabel(c.name)}</span></div><span className="text-ink dark:text-gray-100 font-medium">{formatMoney(c.amount, group.currency)}</span></div>))}</div>
        </div>
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-ink dark:text-gray-100 mb-4">Monthly trend</h3>
          {monthData.length === 0 ? <p className="text-sm text-muted dark:text-darkmuted">No data yet.</p> : (<div className="h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={monthData}><CartesianGrid strokeDasharray="3 3" stroke="#E6E4EE" /><XAxis dataKey="month" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip formatter={(v) => formatMoney(v, group.currency)} /><Line type="monotone" dataKey="amount" stroke="#403D88" strokeWidth={2.5} dot={{ fill: '#403D88', r: 3 }} /></LineChart></ResponsiveContainer></div>)}
        </div>
      </div>
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-ink dark:text-gray-100 mb-4">Member contributions (paid)</h3>
        {memberData.length === 0 ? <p className="text-sm text-muted dark:text-darkmuted">No data yet.</p> : (<div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={memberData} layout="vertical" margin={{ left: 20 }}><CartesianGrid strokeDasharray="3 3" stroke="#E6E4EE" /><XAxis type="number" tick={{ fontSize: 12 }} /><YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={90} /><Tooltip formatter={(v) => formatMoney(v, group.currency)} /><Bar dataKey="amount" fill="#8B639B" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer></div>)}
      </div>
    </div>
  );
}

function ActivityTab({ activity }) {
  if (!activity) return <div className="card p-10 text-center text-sm text-muted dark:text-darkmuted">Loading...</div>;
  if (activity.length === 0) return <div className="card"><EmptyState icon={Activity} title="No activity yet" subtitle="Group actions will appear here." /></div>;
  return (<div className="card divide-y divide-border dark:divide-darkborder">{activity.map(a => (<div key={a.id} className="px-5 py-4 flex items-start gap-3"><div className="w-2 h-2 rounded-full bg-highlight mt-2 shrink-0" /><div className="min-w-0"><p className="text-sm text-ink dark:text-gray-100"><span className="font-medium">{a.user_name}</span> <span className="text-muted dark:text-darkmuted">{a.details || a.action.replace(/_/g, ' ')}</span></p><p className="text-xs text-muted dark:text-darkmuted mt-1">{new Date(a.timestamp).toLocaleString()}</p></div></div>))}</div>);
}

function AddMemberModal({ open, onClose, groupId, onSaved }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setEmail(''); setError(''); } }, [open]);
  const submit = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try { await api.post(`/api/groups/${groupId}/members`, { email }); onSaved(); onClose(); }
    catch (err) { setError(err.response?.data?.detail || 'Could not add member'); }
    finally { setSaving(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Add member">
      {error && <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Member email</label><input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="friend@example.com" required autoFocus /><p className="text-xs text-muted dark:text-darkmuted mt-1.5">The user must already have a SmartSplit account.</p></div>
        <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Adding...' : 'Add member'}</button></div>
      </form>
    </Modal>
  );
}

function SettleModal({ open, onClose, group, balances, currentUser, onSaved }) {
  const members = group?.members || [];
  const [fromUser, setFromUser] = useState('');
  const [toUser, setToUser] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(''); setNote(''); setDate(new Date().toISOString().slice(0, 10));
    const sug = balances?.suggested_transfers?.[0];
    if (sug) { setFromUser(String(sug.from_user_id)); setToUser(String(sug.to_user_id)); setAmount(String(sug.amount)); }
    else {
      setFromUser(String(currentUser?.id || members[0]?.user_id || ''));
      const other = members.find(m => m.user_id !== currentUser?.id);
      setToUser(String(other?.user_id || members[0]?.user_id || ''));
      setAmount('');
    }
  }, [open, balances, currentUser, members]);

  const submit = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      await api.post(`/api/groups/${group.id}/settlements`, { from_user_id: Number(fromUser), to_user_id: Number(toUser), amount: Number(amount), settled_at: date, note });
      onSaved(); onClose();
    } catch (err) { setError(err.response?.data?.detail || 'Could not record settlement'); }
    finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Record a payment">
      {error && <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Payer</label><select className="input" value={fromUser} onChange={e => setFromUser(e.target.value)} required>{members.map(m => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></div>
          <div><label className="label">Receiver</label><select className="input" value={toUser} onChange={e => setToUser(e.target.value)} required>{members.map(m => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Amount ({group.currency})</label><input className="input" type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required /></div>
          <div><label className="label">Date</label><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} required /></div>
        </div>
        <div><label className="label">Note <span className="text-muted font-normal">(optional)</span></label><input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. UPI / cash" /></div>
        <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Mark as paid'}</button></div>
      </form>
    </Modal>
  );
}

function ExpenseModal({ open, onClose, group, currentUser, expense, onSaved }) {
  const members = group?.members || [];
  const editing = !!(expense && !expense.__prefill);
  const prefill = expense?.__prefill ? expense : null;
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('general');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payerId, setPayerId] = useState('');
  const [splitType, setSplitType] = useState('equal');
  const [selected, setSelected] = useState({});
  const [values, setValues] = useState({});
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const src = editing ? expense : (prefill || {});
    setDescription(src.description || '');
    setAmount(src.amount_total != null ? String(src.amount_total) : (src.total != null ? String(src.total) : ''));
    setCategory(src.category || 'general');
    setDate(src.expense_date || src.date || new Date().toISOString().slice(0, 10));
    setPayerId(String(src.payer_id || currentUser?.id || members[0]?.user_id || ''));
    setSplitType(src.split_type || 'equal');
    setNotes(src.notes || '');
    const sel = {}; const vals = {};
    if (editing && expense.splits) {
      expense.splits.forEach(s => { sel[s.user_id] = true; vals[s.user_id] = s.share_value ?? s.amount_owed ?? ''; });
      members.forEach(m => { if (sel[m.user_id] === undefined) sel[m.user_id] = false; });
    } else {
      members.forEach(m => { sel[m.user_id] = true; vals[m.user_id] = ''; });
    }
    setSelected(sel); setValues(vals);
  }, [open, expense, group, currentUser]);

  const selectedMembers = members.filter(m => selected[m.user_id]);
  const total = Number(amount) || 0;

  const splitPreview = useMemo(() => {
    if (!selectedMembers.length || total <= 0) return { rows: [], sum: 0, ok: false, msg: '' };
    const n = selectedMembers.length;
    let rows = [];
    if (splitType === 'equal') {
      const base = Math.floor((total * 100) / n) / 100;
      let rem = round2(total - base * n);
      rows = selectedMembers.map((m, i) => { const extra = i < Math.round(rem * 100) ? 0.01 : 0; return { user_id: m.user_id, name: m.name, amount: round2(base + extra) }; });
    } else if (splitType === 'unequal') {
      rows = selectedMembers.map(m => ({ user_id: m.user_id, name: m.name, amount: round2(Number(values[m.user_id]) || 0) }));
    } else if (splitType === 'percent') {
      rows = selectedMembers.map(m => ({ user_id: m.user_id, name: m.name, amount: round2(total * (Number(values[m.user_id]) || 0) / 100) }));
    } else if (splitType === 'shares') {
      const totalShares = selectedMembers.reduce((a, m) => a + (Number(values[m.user_id]) || 0), 0);
      rows = selectedMembers.map(m => ({ user_id: m.user_id, name: m.name, amount: totalShares > 0 ? round2(total * (Number(values[m.user_id]) || 0) / totalShares) : 0 }));
    }
    const sum = round2(rows.reduce((a, r) => a + r.amount, 0));
    let ok = Math.abs(sum - round2(total)) < 0.011;
    let msg = '';
    if (splitType === 'percent') {
      const pctSum = round2(selectedMembers.reduce((a, m) => a + (Number(values[m.user_id]) || 0), 0));
      if (Math.abs(pctSum - 100) > 0.011) { ok = false; msg = `Percentages sum to ${pctSum}%. Must be 100%.`; }
    }
    if (splitType === 'unequal' && !ok) msg = `Amounts sum to ${formatMoney(sum, group.currency)}. Must equal ${formatMoney(total, group.currency)}.`;
    if (splitType === 'shares') {
      const totalShares = selectedMembers.reduce((a, m) => a + (Number(values[m.user_id]) || 0), 0);
      if (totalShares <= 0) { ok = false; msg = 'Enter shares for each participant.'; }
    }
    if (!msg && !ok) msg = `Split sum mismatch (${sum.toFixed(2)}).`;
    return { rows, sum, ok, msg };
  }, [selectedMembers, total, splitType, values, group.currency]);

  const toggleMember = (uid) => setSelected(s => ({ ...s, [uid]: !s[uid] }));
  const setVal = (uid, v) => setValues(s => ({ ...s, [uid]: v }));

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (!selectedMembers.length) return setError('Select at least one participant.');
    if (total <= 0) return setError('Enter a valid amount.');
    if (!splitPreview.ok) return setError(splitPreview.msg || 'Split does not match total.');
    const splits = selectedMembers.map(m => {
      const row = { user_id: m.user_id };
      if (splitType === 'unequal') row.value = round2(Number(values[m.user_id]) || 0);
      if (splitType === 'percent') row.value = Number(values[m.user_id]) || 0;
      if (splitType === 'shares') row.value = Number(values[m.user_id]) || 0;
      return row;
    });
    const payload = { description: description.trim(), category, amount_total: round2(total), expense_date: date, payer_id: Number(payerId), split_type: splitType, splits, notes: notes || '', receipt_id: prefill?.receipt_id || expense?.receipt_id || null };
    setSaving(true);
    try {
      if (editing) await api.patch(`/api/expenses/${expense.id}`, { ...payload, version: expense.version });
      else await api.post(`/api/groups/${group.id}/expenses`, payload);
      onSaved(); onClose();
    } catch (err) { setError(err.response?.data?.detail || 'Could not save expense'); }
    finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit expense' : 'Add expense'} wide>
      {error && <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
      <form onSubmit={submit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2"><label className="label">Title</label><input className="input" value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Dinner" required /></div>
          <div><label className="label">Amount ({group.currency})</label><input className="input" type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required /></div>
          <div><label className="label">Date</label><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} required /></div>
          <div><label className="label">Paid by</label><select className="input" value={payerId} onChange={e => setPayerId(e.target.value)}>{members.map(m => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></div>
          <div><label className="label">Category</label><select className="input" value={category} onChange={e => setCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}</select></div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="label !mb-0">Split method</label>
            <div className="flex gap-1 bg-surfaceAlt dark:bg-[#2a2935] rounded-lg p-1">
              {[['equal', 'Equal'], ['unequal', 'Unequal'], ['percent', '%'], ['shares', 'Shares']].map(([k, l]) => (
                <button key={k} type="button" onClick={() => setSplitType(k)} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${splitType === k ? 'bg-white dark:bg-darkcard text-primary dark:text-soft shadow-sm' : 'text-muted dark:text-darkmuted hover:text-ink dark:hover:text-white'}`}>{l}</button>
              ))}
            </div>
          </div>
          <div className="border border-border dark:border-darkborder rounded-xl divide-y divide-border dark:divide-darkborder overflow-hidden">
            {members.map(m => (
              <div key={m.user_id} className="flex items-center gap-3 px-3 py-2.5">
                <input type="checkbox" checked={!!selected[m.user_id]} onChange={() => toggleMember(m.user_id)} className="w-4 h-4 accent-[#403D88]" />
                <Avatar name={m.name} color={m.avatar_color} size={28} />
                <span className="text-sm text-ink dark:text-gray-100 flex-1 min-w-0 truncate">{m.name}{m.user_id === currentUser?.id ? ' (you)' : ''}</span>
                {selected[m.user_id] && splitType !== 'equal' && (
                  <input className="input !w-28 !py-1.5 text-right" type="number" step="0.01" min="0" placeholder={splitType === 'percent' ? '%' : splitType === 'shares' ? 'shares' : group.currency} value={values[m.user_id] ?? ''} onChange={e => setVal(m.user_id, e.target.value)} />
                )}
                {selected[m.user_id] && <span className="text-xs text-muted dark:text-darkmuted w-24 text-right shrink-0">{splitPreview.rows.find(r => r.user_id === m.user_id) ? formatMoney(splitPreview.rows.find(r => r.user_id === m.user_id).amount, group.currency) : '—'}</span>}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-2 text-xs">
            <span className="text-muted dark:text-darkmuted">Selected: {selectedMembers.length} · Sum: {formatMoney(splitPreview.sum, group.currency)}</span>
            {total > 0 && <span className={splitPreview.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>{splitPreview.ok ? 'Balanced' : (splitPreview.msg || 'Not balanced')}</span>}
          </div>
        </div>
        <div><label className="label">Notes <span className="text-muted font-normal">(optional)</span></label><input className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional note" /></div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : (editing ? 'Save changes' : 'Add expense')}</button>
        </div>
      </form>
    </Modal>
  );
}

function ScanReceiptModal({ open, onClose, group, onConfirm }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (open) { setFile(null); setPreview(null); setError(''); setResult(null); }
  }, [open]);

  const onFile = (f) => {
    if (!f) return;
    setFile(f); setError(''); setResult(null);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result);
    reader.readAsDataURL(f);
  };

  const scan = async () => {
    if (!file) return;
    setScanning(true); setError('');
    try {
      const fd = new FormData();
      fd.append('group_id', String(group.id));
      fd.append('file', file);
      const { data } = await api.post('/api/receipts/scan', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Scan failed. You can still enter the expense manually.');
    } finally { setScanning(false); }
  };

  const updateExtracted = (key, value) => {
    setResult(r => ({ ...r, extracted: { ...(r?.extracted || {}), [key]: value } }));
  };

  const confirm = () => {
    const ex = result?.extracted || {};
    onConfirm({
      __prefill: true,
      receipt_id: result?.id || null,
      description: ex.merchant || '',
      total: ex.total ?? '',
      amount_total: ex.total ?? '',
      date: ex.date || new Date().toISOString().slice(0,10),
      category: ex.category || 'general',
      currency: ex.currency || group.currency,
      notes: ex.items?.length ? `Items: ${ex.items.map(i => `${i.name} (${i.price})`).join(', ')}` : '',
    });
  };

  return (
    <Modal open={open} onClose={onClose} title="Scan receipt" wide>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="border-2 border-dashed border-border dark:border-darkborder rounded-xl p-5 text-center bg-surfaceAlt/50 dark:bg-[#1a1924]">
            {preview ? (
              <img src={preview} alt="Receipt preview" className="max-h-72 mx-auto rounded-lg object-contain" />
            ) : (
              <div className="py-8">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:text-soft mx-auto flex items-center justify-center mb-3"><Upload size={20} /></div>
                <p className="text-sm font-medium text-ink dark:text-gray-100">Upload a receipt</p>
                <p className="text-xs text-muted dark:text-darkmuted mt-1">JPEG, PNG, WebP, or PDF. Max 10MB.</p>
              </div>
            )}
            <input type="file" accept="image/*,.pdf" onChange={e => onFile(e.target.files?.[0])} className="mt-4 block w-full text-sm text-muted file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-primary file:text-white file:text-sm file:font-medium hover:file:bg-[#363373]" />
          </div>
          {error && <div className="px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
          <div className="flex gap-2">
            <button type="button" onClick={scan} className="btn-primary" disabled={!file || scanning}>{scanning ? 'Scanning...' : 'Scan receipt'}</button>
            <button type="button" onClick={() => { onClose(); }} className="btn-secondary">Cancel</button>
          </div>
          <p className="text-xs text-muted dark:text-darkmuted">Scanning is optional. You can always close this and add the expense manually.</p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-ink dark:text-gray-100">Extracted fields</p>
            {result?.extracted && <span className="chip bg-surfaceAlt text-muted dark:bg-[#2a2935] dark:text-darkmuted">Confidence {Math.round((result.extracted.confidence || 0) * 100)}%</span>}
          </div>

          {result?.duplicate_warning && (
            <div className="px-3 py-2 rounded-lg bg-amber-50 text-amber-800 text-sm border border-amber-100 flex gap-2 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/40">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" /> <span>{result.duplicate_warning}</span>
            </div>
          )}
          {result?.extracted?.warnings?.length > 0 && (
            <div className="px-3 py-2 rounded-lg bg-amber-50 text-amber-800 text-sm border border-amber-100 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/40">
              {result.extracted.warnings.map((w, i) => <div key={i} className="flex gap-2"><AlertTriangle size={14} className="shrink-0 mt-0.5" /><span>{w}</span></div>)}
            </div>
          )}

          <div className="space-y-3">
            <div><label className="label">Merchant</label><input className="input" value={result?.extracted?.merchant || ''} onChange={e => updateExtracted('merchant', e.target.value)} placeholder="Merchant name" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Date</label><input className="input" type="date" value={result?.extracted?.date || ''} onChange={e => updateExtracted('date', e.target.value)} /></div>
              <div><label className="label">Total ({group.currency})</label><input className="input" type="number" step="0.01" min="0" value={result?.extracted?.total ?? ''} onChange={e => updateExtracted('total', e.target.value === '' ? null : Number(e.target.value))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tax</label><input className="input" type="number" step="0.01" min="0" value={result?.extracted?.tax ?? ''} onChange={e => updateExtracted('tax', e.target.value === '' ? null : Number(e.target.value))} /></div>
              <div><label className="label">Category</label><select className="input" value={result?.extracted?.category || 'general'} onChange={e => updateExtracted('category', e.target.value)}>{CATEGORIES.map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}</select></div>
            </div>
          </div>

          {result?.extracted?.items?.length > 0 && (
            <div>
              <p className="label">Detected items</p>
              <div className="border border-border dark:border-darkborder rounded-lg divide-y divide-border dark:divide-darkborder max-h-40 overflow-auto">
                {result.extracted.items.map((it, i) => (
                  <div key={i} className="px-3 py-2 text-sm flex justify-between gap-3"><span className="text-ink dark:text-gray-100 truncate">{it.name}</span><span className="text-muted dark:text-darkmuted shrink-0">{formatMoney(it.price, group.currency)}</span></div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-border dark:border-darkborder">
            <button type="button" onClick={confirm} className="btn-primary w-full justify-center" disabled={!result}>Confirm & continue to split</button>
            <p className="text-[11px] text-muted dark:text-darkmuted mt-2 text-center">Nothing is saved until you confirm the expense in the next step.</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function GroupDetails() {
  const { id } = useParams();
  const groupId = Number(id);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState(null);
  const [settlements, setSettlements] = useState([]);
  const [activity, setActivity] = useState([]);
  const [report, setReport] = useState(null);
  const [tab, setTab] = useState('expenses');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showExpense, setShowExpense] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [showScan, setShowScan] = useState(false);
  const [showMember, setShowMember] = useState(false);
  const [showSettle, setShowSettle] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [filterCategory, setFilterCategory] = useState('');
  const [filterMember, setFilterMember] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [g, e, b, s] = await Promise.all([
        api.get(`/api/groups/${groupId}`),
        api.get(`/api/groups/${groupId}/expenses`),
        api.get(`/api/groups/${groupId}/balances`),
        api.get(`/api/groups/${groupId}/settlements`),
      ]);
      setGroup(g.data); setExpenses(e.data); setBalances(b.data); setSettlements(s.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not load group');
    } finally { setLoading(false); }
  };

  const loadTabData = async (t = tab) => {
    try {
      if (t === 'reports') { const { data } = await api.get(`/api/groups/${groupId}/reports/summary`); setReport(data); }
      if (t === 'activity') { const { data } = await api.get(`/api/groups/${groupId}/activity`); setActivity(data); }
    } catch { /* ignore */ }
  };

  useEffect(() => { loadAll(); }, [groupId]); // eslint-disable-line
  useEffect(() => { loadTabData(tab); }, [tab, groupId]); // eslint-disable-line

  const isAdmin = useMemo(() => {
    const m = group?.members?.find(x => x.user_id === user?.id);
    return m?.role === 'admin' || m?.role === 'owner' || group?.created_by === user?.id;
  }, [group, user]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => (!filterCategory || e.category === filterCategory) && (!filterMember || String(e.payer_id) === String(filterMember) || e.splits?.some(sp => String(sp.user_id) === String(filterMember))));
  }, [expenses, filterCategory, filterMember]);

  const refreshAfterChange = async () => { await loadAll(); await loadTabData(tab); };

  if (loading) return <div className="card p-10 text-center text-sm text-muted dark:text-darkmuted">Loading...</div>;
  if (error) return <div className="card p-8 text-center"><p className="text-red-600 dark:text-red-400">{error}</p><button className="btn-secondary mt-4" onClick={() => navigate('/groups')}>Back to groups</button></div>;
  if (!group) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/groups')} className="text-sm text-muted dark:text-darkmuted hover:text-ink dark:hover:text-white">Groups</button>
            <span className="text-muted dark:text-darkmuted">/</span>
            <h1 className="text-2xl font-semibold text-ink dark:text-gray-100 tracking-tight">{group.name}</h1>
            {group.is_archived && <span className="chip bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">Archived</span>}
          </div>
          <p className="text-sm text-muted dark:text-darkmuted mt-1">{group.members?.length || 0} members · {group.currency}{group.description ? ` · ${group.description}` : ''}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => { setEditingExpense(null); setShowScan(true); }} className="btn-secondary" disabled={group.is_archived}><ScanLine size={16} /> Scan receipt</button>
          <button onClick={() => { setEditingExpense(null); setShowExpense(true); }} className="btn-primary" disabled={group.is_archived}><Plus size={16} /> Add expense</button>
          <div className="relative">
            <button onClick={() => setShowSettings(v => !v)} className="btn-ghost !px-2.5 border border-border dark:border-darkborder"><Settings size={18} /></button>
            {showSettings && <GroupSettingsMenu group={group} isAdmin={isAdmin} onClose={() => setShowSettings(false)} onChanged={refreshAfterChange} />}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-border dark:border-darkborder overflow-x-auto">
        {[
          { k: 'expenses', label: 'Expenses', icon: Receipt },
          { k: 'balances', label: 'Balances', icon: ArrowRightLeft },
          { k: 'members', label: 'Members', icon: Users },
          { k: 'reports', label: 'Reports', icon: BarChart3 },
          { k: 'activity', label: 'Activity', icon: Activity },
        ].map(t => {
          const Icon = t.icon; const active = tab === t.k;
          return <button key={t.k} onClick={() => setTab(t.k)} className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors ${active ? 'border-primary text-primary dark:text-soft dark:border-soft' : 'border-transparent text-muted hover:text-ink dark:text-darkmuted dark:hover:text-white'}`}><Icon size={16} />{t.label}</button>;
        })}
      </div>

      {tab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <select className="input !w-auto min-w-[160px]" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
              <option value="">All categories</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}
            </select>
            <select className="input !w-auto min-w-[160px]" value={filterMember} onChange={e => setFilterMember(e.target.value)}>
              <option value="">All members</option>
              {group.members?.map(m => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
            </select>
            {(filterCategory || filterMember) && <button className="btn-ghost text-xs" onClick={() => { setFilterCategory(''); setFilterMember(''); }}>Clear</button>}
          </div>
          {filteredExpenses.length === 0 ? (
            <div className="card"><EmptyState icon={Receipt} title="No expenses yet" subtitle="Add an expense manually or scan a receipt to get started." action={!group.is_archived && <button onClick={() => setShowExpense(true)} className="btn-primary"><Plus size={16} />Add expense</button>} /></div>
          ) : (
            <div className="card overflow-hidden">
              <div className="divide-y divide-border dark:divide-darkborder">
                {filteredExpenses.map(e => (
                  <div key={e.id} className="px-5 py-4 flex items-center gap-4 hover:bg-surfaceAlt/60 dark:hover:bg-[#252433] transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-primary/8 text-primary flex items-center justify-center shrink-0 dark:bg-primary/20 dark:text-soft"><Receipt size={18} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-ink dark:text-gray-100 truncate">{e.description}</p>
                        <span className="chip bg-surfaceAlt text-muted dark:bg-[#2a2935] dark:text-darkmuted hidden sm:inline-flex">{categoryLabel(e.category)}</span>
                      </div>
                      <p className="text-xs text-muted dark:text-darkmuted mt-0.5">Paid by <span className="text-ink/80 dark:text-gray-300">{e.payer_name}</span> · {formatDate(e.expense_date)}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-semibold text-ink dark:text-gray-100">{formatMoney(e.amount_total, e.currency)}</p>
                      <p className="text-xs text-muted dark:text-darkmuted mt-0.5">{e.split_type}</p>
                    </div>
                    {!group.is_archived && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => { setEditingExpense(e); setShowExpense(true); }} className="btn-ghost !px-2" title="Edit"><Pencil size={15} /></button>
                        <button onClick={async () => { if (!confirm('Delete this expense?')) return; await api.delete(`/api/expenses/${e.id}`); refreshAfterChange(); }} className="btn-ghost !px-2 hover:!text-red-600" title="Delete"><Trash2 size={15} /></button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'balances' && <BalancesTab group={group} balances={balances} settlements={settlements} currentUser={user} onRefresh={refreshAfterChange} onSettle={() => setShowSettle(true)} />}
      {tab === 'members' && <MembersTab group={group} isAdmin={isAdmin} onAdd={() => setShowMember(true)} onRefresh={refreshAfterChange} />}
      {tab === 'reports' && <ReportsTab group={group} report={report} />}
      {tab === 'activity' && <ActivityTab activity={activity} />}

      <ExpenseModal open={showExpense} onClose={() => { setShowExpense(false); setEditingExpense(null); }} group={group} currentUser={user} expense={editingExpense} onSaved={refreshAfterChange} />
      <ScanReceiptModal open={showScan} onClose={() => setShowScan(false)} group={group} onConfirm={(prefill) => { setShowScan(false); setEditingExpense(prefill); setShowExpense(true); }} />
      <AddMemberModal open={showMember} onClose={() => setShowMember(false)} groupId={group.id} onSaved={refreshAfterChange} />
      <SettleModal open={showSettle} onClose={() => setShowSettle(false)} group={group} balances={balances} currentUser={user} onSaved={refreshAfterChange} />
    </div>
  );
}
