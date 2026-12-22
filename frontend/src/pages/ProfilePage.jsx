import { useState } from 'react';
import { Save, Lock } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar } from '../components/Badges';
import { ErrorAlert } from '../components/States';

const COLORS = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#e11d48', '#7c3aed', '#2563eb', '#0d9488'];

export default function ProfilePage() {
  const { user, updateCurrentUser } = useAuth();
  const { showToast } = useToast();

  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    job_title: user?.job_title || '',
    avatar_color: user?.avatar_color || '#4f46e5',
  });
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwdError, setPwdError] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const { data } = await api.put(`/users/${user.id}`, {
        full_name: profileForm.full_name.trim(),
        job_title: profileForm.job_title.trim() || null,
        avatar_color: profileForm.avatar_color,
      });
      updateCurrentUser(data);
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      setProfileError(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError('');
    if (pwdForm.new_password.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      setPwdError('New passwords do not match.');
      return;
    }

    setSavingPwd(true);
    try {
      await api.put('/auth/password', {
        current_password: pwdForm.current_password,
        new_password: pwdForm.new_password,
      });
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      setPwdError(getErrorMessage(err));
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div style={{ maxWidth: 820, display: 'grid', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Your Profile</h1>
          <p className="page-subtitle">Manage your personal information and account security.</p>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Account Details</h3>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 22 }}>
            <Avatar user={{ ...user, ...profileForm }} size="lg" />
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{user?.full_name}</div>
              <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>{user?.email}</div>
              <span className="badge badge-role" style={{ marginTop: 6 }}>{user?.role}</span>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="form-grid">
            {profileError && (
              <div className="form-group full">
                <ErrorAlert message={profileError} />
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                className="input"
                required
                minLength={2}
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-title">Job Title</label>
              <input
                id="prof-title"
                className="input"
                placeholder="e.g. Full-Stack Engineer"
                value={profileForm.job_title}
                onChange={(e) => setProfileForm({ ...profileForm, job_title: e.target.value })}
              />
            </div>

            <div className="form-group full">
              <label className="form-label">Avatar Color</label>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setProfileForm({ ...profileForm, avatar_color: color })}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: '50%',
                      background: color,
                      border: profileForm.avatar_color === color ? '3px solid #0f172a' : '2px solid #fff',
                      boxShadow: '0 0 0 1px #cbd5e1',
                      cursor: 'pointer',
                    }}
                    aria-label={`Select color ${color}`}
                  />
                ))}
              </div>
            </div>

            <div className="form-group full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                <Save size={15} /> {savingProfile ? 'Saving…' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Lock size={16} /> Change Password
          </h3>
        </div>
        <div className="card-body">
          <form onSubmit={handleChangePassword} className="form-grid">
            {pwdError && (
              <div className="form-group full">
                <ErrorAlert message={pwdError} />
              </div>
            )}

            <div className="form-group full">
              <label className="form-label" htmlFor="curr-pwd">Current Password</label>
              <input
                id="curr-pwd"
                type="password"
                className="input"
                required
                value={pwdForm.current_password}
                onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="new-pwd">New Password</label>
              <input
                id="new-pwd"
                type="password"
                className="input"
                required
                minLength={8}
                value={pwdForm.new_password}
                onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirm-pwd">Confirm New Password</label>
              <input
                id="confirm-pwd"
                type="password"
                className="input"
                required
                value={pwdForm.confirm_password}
                onChange={(e) => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
              />
            </div>

            <div className="form-group full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-secondary" disabled={savingPwd}>
                {savingPwd ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
