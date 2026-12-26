import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Wallet } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMsg, setResetMsg] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState(1);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/');
    } catch (err) {
      console.error('Login failed:', err);
      setError(getApiErrorMessage(err, 'Unable to sign in'));
    } finally { setLoading(false); }
  };

  const requestReset = async (e) => {
    e.preventDefault();
    setResetMsg(''); setError('');
    try {
      const { data } = await api.post('/api/auth/password-reset/request', { email: resetEmail });
      setResetMsg('If the account exists, a reset token was generated.');
      if (data.dev_reset_token) { setResetToken(data.dev_reset_token); setResetStep(2); }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not request reset'));
    }
  };

  const confirmReset = async (e) => {
    e.preventDefault(); setError('');
    try {
      await api.post('/api/auth/password-reset/confirm', { token: resetToken, new_password: newPassword });
      setResetMsg('Password updated. You can sign in now.');
      setShowReset(false); setResetStep(1); setResetToken(''); setNewPassword('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not reset password'));
    }
  };

  return (
    <div className="min-h-screen bg-surfaceAlt dark:bg-darkbg flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 justify-center mb-8">
          <div className="w-11 h-11 rounded-2xl bg-primary flex items-center justify-center text-white"><Wallet size={22} /></div>
          <span className="text-2xl font-bold text-ink dark:text-white tracking-tight">SmartSplit</span>
        </div>
        <div className="card p-8">
          <h1 className="text-xl font-semibold text-ink dark:text-gray-100">Welcome back</h1>
          <p className="text-sm text-muted dark:text-darkmuted mt-1 mb-6">Sign in to your account.</p>
          {error && <div className="mb-4 px-3 py-2.5 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/40">{error}</div>}
          {resetMsg && <div className="mb-4 px-3 py-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-sm border border-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/40">{resetMsg}</div>}

          {!showReset ? (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoFocus />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label !mb-0">Password</label>
                  <button type="button" onClick={()=>{setShowReset(true); setResetEmail(email);}} className="text-xs text-primary dark:text-soft hover:underline">Forgot password?</button>
                </div>
                <input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
              </div>
              <button type="submit" className="btn-primary w-full justify-center !py-2.5" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {resetStep === 1 ? (
                <form onSubmit={requestReset} className="space-y-4">
                  <div>
                    <label className="label">Email</label>
                    <input className="input" type="email" value={resetEmail} onChange={e=>setResetEmail(e.target.value)} required />
                  </div>
                  <button type="submit" className="btn-primary w-full justify-center">Request reset</button>
                </form>
              ) : (
                <form onSubmit={confirmReset} className="space-y-4">
                  <div>
                    <label className="label">Reset token</label>
                    <input className="input" value={resetToken} onChange={e=>setResetToken(e.target.value)} required />
                    <p className="text-xs text-muted dark:text-darkmuted mt-1.5">Dev mode shows the token automatically. In production this would arrive by email.</p>
                  </div>
                  <div>
                    <label className="label">New password</label>
                    <input className="input" type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required minLength={6} />
                  </div>
                  <button type="submit" className="btn-primary w-full justify-center">Update password</button>
                </form>
              )}
              <button type="button" onClick={()=>{setShowReset(false); setResetStep(1); setError('');}} className="btn-secondary w-full justify-center">Back to sign in</button>
            </div>
          )}

          <p className="text-sm text-muted dark:text-darkmuted mt-6 text-center">
            New here? <Link to="/register" className="text-primary dark:text-soft font-medium hover:underline">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
