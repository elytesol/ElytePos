import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useSiteAuth } from '../context/SiteAuthContext';
import { useToast } from '../components/Toast';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { register } = useSiteAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.password) {
      setError('Fill in your name, email, phone and password.');
      return;
    }
    if (form.password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const client = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        company: form.company.trim() || undefined,
        password: form.password,
      });
      toast.success(`Account created. Welcome, ${String(client?.name || form.name).split(' ')[0]}!`);
      navigate(client?.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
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
          <span className="eyebrow eyebrow-light">Create your account</span>
          <h2>One account for everything ElytePOS.</h2>
          <p>
            Register now to keep your licences, orders and M-Pesa settings together. Already bought
            a plan? Your licence appears here as soon as payment is confirmed.
          </p>
          <ul className="auth-visual-list">
            <li><CheckCircle2 size={17} /> Free account, no commitment</li>
            <li><CheckCircle2 size={17} /> Buy and pay from checkout</li>
            <li><CheckCircle2 size={17} /> Manage credentials and API keys</li>
            <li><CheckCircle2 size={17} /> Get expiry reminders before renewal</li>
          </ul>
          <div className="auth-visual-foot"><Headphones size={18} /> Questions? Call 0729161741</div>
        </div>

        <div className="auth-card-wrap">
          <div className="auth-card">
            <Link to="/" className="auth-back"><ArrowLeft size={15} /> Back to website</Link>
            <span className="eyebrow">Get started</span>
            <h1>Create your account</h1>
            <p className="auth-subtitle">It takes less than a minute.</p>

            <form onSubmit={submit} className="auth-form">
              <label className="field">
                <span>Full name</span>
                <div className="input-with-icon">
                  <UserRound size={17} />
                  <input type="text" placeholder="Jane Wanjiku" value={form.name} onChange={update('name')} autoComplete="name" />
                </div>
              </label>
              <div className="form-row">
                <label className="field">
                  <span>Email address</span>
                  <div className="input-with-icon">
                    <Mail size={17} />
                    <input type="email" placeholder="you@yourshop.co.ke" value={form.email} onChange={update('email')} autoComplete="email" />
                  </div>
                </label>
                <label className="field">
                  <span>Phone number</span>
                  <div className="input-with-icon">
                    <Phone size={17} />
                    <input type="tel" placeholder="0712 345 678" value={form.phone} onChange={update('phone')} autoComplete="tel" />
                  </div>
                </label>
              </div>
              <label className="field">
                <span>Company / shop name <em>(optional)</em></span>
                <div className="input-with-icon">
                  <Building2 size={17} />
                  <input type="text" placeholder="Mavuno Supermarket" value={form.company} onChange={update('company')} autoComplete="organization" />
                </div>
              </label>
              <label className="field">
                <span>Password</span>
                <div className="input-with-icon">
                  <Lock size={17} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="At least 8 characters"
                    value={form.password}
                    onChange={update('password')}
                    autoComplete="new-password"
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
                {busy ? 'Creating account…' : <>Create account <ArrowRight size={17} /></>}
              </button>
            </form>

            <p className="auth-switch">
              Already have an account? <Link to="/login">Log in</Link>
            </p>
            <div className="auth-security"><ShieldCheck size={15} /> Your details are encrypted in transit</div>
          </div>
        </div>
      </div>
    </div>
  );
}
