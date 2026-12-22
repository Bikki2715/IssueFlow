import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ErrorAlert } from '../components/States';
import { getErrorMessage } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
    job_title: '',
    role: 'Developer',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
        job_title: form.job_title.trim() || null,
        role: form.role,
      });
      showToast(`Account created! Welcome, ${user.full_name}.`, 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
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
          <h1>Ship better software with complete clarity.</h1>
          <p>
            Join your engineering workspace to manage sprints, prioritize bugs, assign tasks, and
            monitor delivery health in one clean interface.
          </p>
        </div>

        <div style={{ fontSize: 12.5, color: '#64748b' }}>
          IssueFlow &copy; {new Date().getFullYear()}
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card" style={{ maxWidth: 480 }}>
          <h2>Create your account</h2>
          <p className="page-subtitle" style={{ marginBottom: 22 }}>
            Get started in seconds with IssueFlow.
          </p>

          <form onSubmit={handleSubmit} className="form-grid">
            {error && (
              <div className="form-group full">
                <ErrorAlert message={error} />
              </div>
            )}

            <div className="form-group full">
              <label className="form-label" htmlFor="reg-name">Full name *</label>
              <input
                id="reg-name"
                className="input"
                required
                minLength={2}
                placeholder="Jane Doe"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>

            <div className="form-group full">
              <label className="form-label" htmlFor="reg-email">Email address *</label>
              <input
                id="reg-email"
                type="email"
                className="input"
                required
                placeholder="jane@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-role">Role</label>
              <select
                id="reg-role"
                className="select"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="Developer">Developer</option>
                <option value="Tester">Tester</option>
                <option value="Project Manager">Project Manager</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-title">Job title</label>
              <input
                id="reg-title"
                className="input"
                placeholder="Software Engineer"
                value={form.job_title}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">Password *</label>
              <input
                id="reg-password"
                type="password"
                className="input"
                required
                minLength={8}
                placeholder="Min 8 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-confirm">Confirm password *</label>
              <input
                id="reg-confirm"
                type="password"
                className="input"
                required
                placeholder="Repeat password"
                value={form.confirm_password}
                onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
              />
            </div>

            <div className="form-group full" style={{ marginTop: 4 }}>
              <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
                {submitting ? 'Creating account…' : 'Create account'}
              </button>
            </div>
          </form>

          <p style={{ margin: '18px 0 0', fontSize: 13.5, textAlign: 'center', color: 'var(--text-muted)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--brand)', fontWeight: 600 }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
