import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Check, AlertTriangle, MessageSquare, UserCheck, FolderKanban, Info } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatRelativeTime } from '../utils/constants';
import { EmptyState, ErrorAlert, LoadingState } from '../components/States';

const TYPE_ICONS = {
  assignment: { icon: <UserCheck size={16} />, bg: '#eef2ff', color: '#4f46e5' },
  status: { icon: <Info size={16} />, bg: '#f0f9ff', color: '#0284c7' },
  comment: { icon: <MessageSquare size={16} />, bg: '#ecfdf5', color: '#059669' },
  deadline: { icon: <AlertTriangle size={16} />, bg: '#fffbeb', color: '#d97706' },
  overdue: { icon: <AlertTriangle size={16} />, bg: '#fff1f2', color: '#e11d48' },
  project: { icon: <FolderKanban size={16} />, bg: '#f5f3ff', color: '#7c3aed' },
  info: { icon: <Bell size={16} />, bg: '#f1f5f9', color: '#475569' },
};

export default function NotificationsPage() {
  const { setUnreadCount } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/notifications', { params: { unread_only: unreadOnly } });
      setItems(data.items);
      setUnreadCount(data.unread_count);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, setUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (notifId) => {
    try {
      await api.patch(`/notifications/${notifId}/read`);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      showToast('All notifications marked as read.', 'success');
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div style={{ maxWidth: 900 }}>
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p className="page-subtitle">
            Stay up to date with assignments, status updates, comments, and approaching deadlines.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
            />
            Unread only
          </label>
          <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>
            <CheckCheck size={15} /> Mark all read
          </button>
        </div>
      </div>

      <ErrorAlert message={error} />

      <div className="card">
        {loading ? (
          <LoadingState label="Loading notifications…" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Bell size={38} />}
            title="You're all caught up"
            description={unreadOnly ? 'No unread notifications right now.' : 'New alerts will appear here.'}
          />
        ) : (
          <div>
            {items.map((n) => {
              const meta = TYPE_ICONS[n.notification_type] || TYPE_ICONS.info;
              const target = n.issue_id
                ? `/issues/${n.issue_id}`
                : n.project_id
                ? `/projects/${n.project_id}`
                : null;

              return (
                <div key={n.id} className={`notif-item ${n.is_read ? '' : 'unread'}`}>
                  <div className="stat-icon" style={{ background: meta.bg, color: meta.color }}>
                    {meta.icon}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 14 }}>{n.title}</strong>
                      {!n.is_read && (
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: 'var(--brand)',
                            display: 'inline-block',
                          }}
                        />
                      )}
                    </div>
                    <p style={{ margin: '3px 0 6px', color: 'var(--text-secondary)', fontSize: 13.5 }}>
                      {n.message}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12, color: 'var(--text-muted)' }}>
                      <span>{formatRelativeTime(n.created_at)}</span>
                      {target && (
                        <Link to={target} style={{ color: 'var(--brand)', fontWeight: 600 }}>
                          View details →
                        </Link>
                      )}
                    </div>
                  </div>
                  {!n.is_read && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => markRead(n.id)}
                    >
                      <Check size={14} /> Mark read
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
