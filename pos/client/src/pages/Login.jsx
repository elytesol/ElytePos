import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import Spinner from '../components/Spinner';

const DEMO_ACCOUNTS = [
  { role: 'Administrator', username: 'admin', password: 'admin123' },
  { role: 'Manager', username: 'manager', password: 'manager123' },
  { role: 'Cashier', username: 'cashier', password: 'cashier123' },
  { role: 'Stock keeper', username: 'stockkeeper', password: 'stock123' }
];

export default function Login() {
  const { user, loading, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const intended = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (user) navigate(intended, { replace: true });
  }, [user, intended, navigate]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Enter both your username and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      toast.success('Welcome back!');
      navigate(intended, { replace: true });
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="login-loading"><Spinner label="Loading…" /></div>;
  if (user) return <Navigate to={intended} replace />;

  return (
    <div className="login-page">
      <div className="login-brand-panel">
        <div className="login-brand-top">
          <span className="brand-mark brand-mark-light"><ShieldCheck size={24} /></span>
          <strong>ElytePOS</strong>
        </div>
        <div className="login-brand-copy">
          <span className="login-eyebrow"><Sparkles size={15} /> Built for Kenyan bars</span>
          <h1>Sell faster.<br />Track everything.<br />Grow daily.</h1>
          <p>A complete point of sale with live stock, M-Pesa payments and clear reports — all in one place.</p>
          <div className="login-features">
            <div><span>01</span> Fast checkout with barcode and M-Pesa support</div>
            <div><span>02</span> Real-time inventory and low-stock alerts</div>
            <div><span>03</span> Daily collections and performance reports</div>
          </div>
        </div>
        <div className="login-brand-footer">© {new Date().getFullYear()} Elytesol Tech · Nairobi, Kenya</div>
      </div>

      <div className="login-form-panel">
        <div className="login-card">
          <span className="login-mobile-brand"><ShieldCheck size={22} /> ElytePOS</span>
          <h2>Sign in to your workspace</h2>
          <p className="muted">Use your staff account to continue.</p>

          <form onSubmit={submit}>
            <label className="field">
              <span>Username</span>
              <div className="input-with-icon">
                <UserRound size={17} />
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="e.g. admin"
                  autoComplete="username"
                  autoFocus
                />
              </div>
            </label>
            <label className="field">
              <span>Password</span>
              <div className="input-with-icon">
                <LockKeyhole size={17} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Your password"
                  autoComplete="current-password"
                />
                <button type="button" className="input-icon-button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            {error && <div className="form-error"><AlertCircle size={16} /> {error}</div>}

            <button type="submit" className="btn btn-primary btn-block login-submit" disabled={submitting}>
              {submitting ? <Spinner size={17} label="Signing in…" /> : 'Sign in'}
            </button>
          </form>

          <div className="demo-box">
            <strong>Demo accounts</strong>
            <p>Click a role to fill in the credentials.</p>
            <div className="demo-grid">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.username}
                  type="button"
                  className="demo-account"
                  onClick={() => { setUsername(account.username); setPassword(account.password); setError(''); }}
                >
                  <span>{account.role}</span>
                  <small>{account.username} / {account.password}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
