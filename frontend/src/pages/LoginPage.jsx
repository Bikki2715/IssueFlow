import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Layers, ShieldCheck, BarChart3, BellRing, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ErrorAlert } from '../components/States';
import { getErrorMessage } from '../services/api';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@issueflow.io' },
  { label: 'PM', email: 'pm@issueflow.io' },
  { label: 'Developer', email: 'dev@issueflow.io' },
  { label: 'Tester', email: 'tester@issueflow.io' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      showToast(`Welcome back, ${user.full_name}!`, 'success');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <div className="brand-mark">
            <Layers size={19} />
          </div>
          <span style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>
            IssueFlow
          </span>
        </div>

        <div>
          <h1>Track every issue from report to release.</h1>
          <p>
            A modern issue tracking and project management workspace built for engineering teams,
            product managers, and QA leads.
          </p>
          <div className="auth-features">
            <div className="auth-feature-item">
              <ShieldCheck size={18} color="#818cf8" />
              <span>JWT authentication with role-based access control</span>
            </div>
            <div className="auth-feature-item">
              <BarChart3 size={18} color="#34d399" />
              <span>Real-time priority & project progress analytics</span>
            </div>
            <div className="auth-feature-item">
              <BellRing size={18} color="#fbbf24" />
              <span>Automated assignment, comment & overdue alerts</span>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={18} color="#38bdf8" />
              <span>Full audit trail across projects and issue history</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12.5, color: '#64748b' }}>
          IssueFlow &copy; {new Date().getFullYear()} &middot; FastAPI + React + SQLAlchemy
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          <h2>Sign in to IssueFlow</h2>
          <p className="page-subtitle" style={{ marginBottom: 22 }}>
            Enter your credentials to access your workspace.
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 15 }}>
            <ErrorAlert message={error} />

            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                className="input"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="input"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={submitting}
              style={{ marginTop: 4 }}
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p style={{ margin: '18px 0 0', fontSize: 13.5, textAlign: 'center', color: 'var(--text-muted)' }}>
            New to IssueFlow?{' '}
            <Link to="/register" style={{ color: 'var(--brand)', fontWeight: 600 }}>
              Create an account
            </Link>
          </p>

          <div className="demo-accounts">
            <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
              Demo accounts (password: <code>Password123!</code>)
            </div>
            <div className="demo-chip-row">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fillDemo(acct.email)}
                >
                  {acct.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
