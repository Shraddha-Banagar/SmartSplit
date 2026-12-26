import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Wallet } from 'lucide-react';
import { getApiErrorMessage } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/');
    } catch (err) {
      console.error('Register failed:', err);
      setError(getApiErrorMessage(err, 'Unable to create account'));
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-surfaceAlt dark:bg-darkbg flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 justify-center mb-8">
          <div className="w-11 h-11 rounded-2xl bg-primary flex items-center justify-center text-white"><Wallet size={22} /></div>
          <span className="text-2xl font-bold text-ink dark:text-white tracking-tight">SmartSplit</span>
        </div>
        <div className="card p-8">
          <h1 className="text-xl font-semibold text-ink dark:text-gray-100">Create your account</h1>
          <p className="text-sm text-muted dark:text-darkmuted mt-1 mb-6">Start splitting expenses fairly.</p>
          {error && <div className="mb-4 px-3 py-2.5 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Full name</label>
              <input className="input" value={name} onChange={e=>setName(e.target.value)} required autoFocus />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={6} />
              <p className="text-xs text-muted dark:text-darkmuted mt-1.5">At least 6 characters.</p>
            </div>
            <button type="submit" className="btn-primary w-full justify-center !py-2.5" disabled={loading}>
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>
          <p className="text-sm text-muted dark:text-darkmuted mt-6 text-center">
            Already have an account? <Link to="/login" className="text-primary dark:text-soft font-medium hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
