import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useSiteAuth } from '../context/SiteAuthContext';
import { useToast } from '../components/Toast';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { login } = useSiteAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError('Enter both your email address and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const client = await login(form.email.trim(), form.password);
      toast.success(`Welcome back${client?.name ? `, ${String(client.name).split(' ')[0]}` : ''}!`);
      const requested = location.state?.from?.pathname;
      navigate(client?.role === 'admin' ? '/admin' : requested || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="container auth-grid">
        <div className="auth-visual">
          <div className="auth-visual-glow" aria-hidden="true" />
          <span className="eyebrow eyebrow-light">Client portal</span>
          <h2>Your licences, orders and settings — all in one place.</h2>
          <p>
            Sign in to download your installers, check licence expiry, manage your own M-Pesa
            credentials and generate API keys.
          </p>
          <ul className="auth-visual-list">
            <li><CheckCircle2 size={17} /> See every licence and its expiry date</li>
            <li><CheckCircle2 size={17} /> Configure your Paybill, Till and Daraja keys</li>
            <li><CheckCircle2 size={17} /> Track orders and M-Pesa receipts</li>
            <li><CheckCircle2 size={17} /> Create API keys for integrations</li>
          </ul>
          <div className="auth-visual-foot">
            <Headphones size={18} /> Need help? Call 0729161741
          </div>
        </div>

        <div className="auth-card-wrap">
          <div className="auth-card">
            <Link to="/" className="auth-back"><ArrowLeft size={15} /> Back to website</Link>
            <span className="eyebrow">Welcome back</span>
            <h1>Log in to ElytePOS</h1>
            <p className="auth-subtitle">Enter your details to access your client portal.</p>

            <form onSubmit={submit} className="auth-form">
              <label className="field">
                <span>Email address</span>
                <div className="input-with-icon">
                  <Mail size={17} />
                  <input
                    type="email"
                    placeholder="you@yourshop.co.ke"
                    value={form.email}
                    onChange={update('email')}
                    autoComplete="email"
                  />
                </div>
              </label>
              <label className="field">
                <span>Password</span>
                <div className="input-with-icon">
                  <Lock size={17} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={update('password')}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="input-action"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>

              {error && <div className="form-alert">{error}</div>}

              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? 'Signing in…' : <>Log in <ArrowRight size={17} /></>}
              </button>
            </form>

            <p className="auth-switch">
              New to ElytePOS? <Link to="/register">Create an account</Link>
            </p>
            <div className="auth-security"><ShieldCheck size={15} /> Protected login · your data stays yours</div>
          </div>
        </div>
      </div>
    </div>
  );
}
