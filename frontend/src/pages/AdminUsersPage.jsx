import { useCallback, useEffect, useState } from 'react';
import { Search, Shield, Trash2, UserCheck, UserX } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { USER_ROLES, formatDate } from '../utils/constants';
import { Avatar } from '../components/Badges';
import { ErrorAlert, LoadingState } from '../components/States';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { include_inactive: true };
      if (search.trim()) params.search = search.trim();
      const { data } = await api.get('/users', { params });
      setUsers(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(loadUsers, 180);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  const handleRoleChange = async (targetUser, newRole) => {
    try {
      await api.put(`/users/${targetUser.id}`, { role: newRole });
      showToast(`Updated ${targetUser.full_name}'s role to ${newRole}.`, 'success');
      loadUsers();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleToggleActive = async (targetUser) => {
    try {
      await api.put(`/users/${targetUser.id}`, { is_active: !targetUser.is_active });
      showToast(
        targetUser.is_active
          ? `Deactivated ${targetUser.full_name}.`
          : `Reactivated ${targetUser.full_name}.`,
        'success'
      );
      loadUsers();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (targetUser) => {
    if (!window.confirm(`Delete or deactivate ${targetUser.full_name}?`)) return;
    try {
      const { data } = await api.delete(`/users/${targetUser.id}`);
      showToast(data.message || 'User removed.', 'success');
      loadUsers();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Shield size={22} color="#4f46e5" /> User Management
          </h1>
          <p className="page-subtitle">
            Manage workspace members, role-based access levels, and account status.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-input-wrap" style={{ maxWidth: 380 }}>
            <Search size={16} />
            <input
              className="input"
              placeholder="Search users by name or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 'auto' }}>
            {users.length} accounts
          </span>
        </div>

        {error && (
          <div style={{ padding: 16 }}>
            <ErrorAlert message={error} />
          </div>
        )}

        {loading ? (
          <LoadingState label="Loading users…" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Job Title</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="user-chip">
                          <Avatar user={u} size="sm" />
                          <strong>{u.full_name}</strong>
                          {isSelf && <span className="badge badge-role">You</span>}
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{u.email}</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>{u.job_title || '—'}</td>
                      <td>
                        <select
                          className="select"
                          style={{ padding: '5px 8px', fontSize: 12.5, minWidth: 145 }}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          disabled={isSelf}
                        >
                          {USER_ROLES.map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <span
                          className="badge"
                          style={
                            u.is_active
                              ? { background: '#ecfdf5', color: '#047857', borderColor: '#a7f3d0' }
                              : { background: '#f1f5f9', color: '#64748b', borderColor: '#cbd5e1' }
                          }
                        >
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        {formatDate(u.created_at)}
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleToggleActive(u)}
                                title={u.is_active ? 'Deactivate' : 'Reactivate'}
                              >
                                {u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDelete(u)}
                                title="Delete or deactivate user"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
