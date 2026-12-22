import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  Trash2,
  Send,
  AlertTriangle,
  History,
  MessageSquare,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ISSUE_STATUSES, formatDate, formatRelativeTime } from '../utils/constants';
import { Avatar, PriorityBadge, StatusBadge, TypeBadge } from '../components/Badges';
import { EmptyState, ErrorAlert, LoadingState } from '../components/States';

export default function IssueDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [issue, setIssue] = useState(null);
  const [comments, setComments] = useState([]);
  const [users, setUsers] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [issueRes, commentsRes, usersRes] = await Promise.all([
        api.get(`/issues/${id}`),
        api.get(`/issues/${id}/comments`),
        api.get('/users'),
      ]);
      setIssue(issueRes.data);
      setComments(commentsRes.data);
      setUsers(usersRes.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (newStatus) => {
    try {
      const { data } = await api.patch(`/issues/${issue.id}/status`, { status: newStatus });
      setIssue(data);
      showToast(`Status updated to ${newStatus}.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleAssigneeChange = async (newAssigneeId) => {
    try {
      const { data } = await api.patch(`/issues/${issue.id}/assign`, {
        assignee_id: newAssigneeId ? Number(newAssigneeId) : null,
      });
      setIssue(data);
      showToast('Assignee updated.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPosting(true);
    try {
      const { data } = await api.post(`/issues/${issue.id}/comments`, {
        content: commentText.trim(),
      });
      setComments((prev) => [...prev, data]);
      setCommentText('');
      showToast('Comment added.', 'success');
      const issueRes = await api.get(`/issues/${issue.id}`);
      setIssue(issueRes.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete issue ${issue.issue_key}? This cannot be undone.`)) return;
    try {
      await api.delete(`/issues/${issue.id}`);
      showToast(`Issue ${issue.issue_key} deleted.`, 'success');
      navigate('/issues');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingState label="Loading issue details…" />;
  if (error) return <ErrorAlert message={error} />;
  if (!issue) return null;

  const canDelete =
    user?.role === 'Admin' ||
    user?.role === 'Project Manager' ||
    user?.id === issue.reporter_id;

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link to="/issues" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} /> Back to Issues
        </Link>
      </div>

      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <span className="badge-key">{issue.issue_key}</span>
            <TypeBadge type={issue.issue_type} />
            <PriorityBadge priority={issue.priority} />
            <StatusBadge status={issue.status} />
            {issue.is_overdue && (
              <span className="badge badge-overdue">
                <AlertTriangle size={12} /> Overdue
              </span>
            )}
          </div>
          <h1>{issue.title}</h1>
          <p className="page-subtitle">
            Reported by <strong>{issue.reporter?.full_name}</strong> &middot; Created {formatDate(issue.created_at)}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <Link to={`/issues/${issue.id}/edit`} className="btn btn-secondary btn-sm">
            <Edit3 size={14} /> Edit Issue
          </Link>
          {canDelete && (
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="grid-detail">
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Description</h3>
            </div>
            <div className="card-body">
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', color: issue.description ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                {issue.description || 'No description provided for this issue.'}
              </p>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <MessageSquare size={16} /> Comments ({comments.length})
              </h3>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 14 }}>
              {comments.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
                  No comments yet. Start the discussion below.
                </p>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="comment-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div className="user-chip">
                        <Avatar user={comment.author} size="sm" />
                        <strong style={{ fontSize: 13 }}>{comment.author?.full_name}</strong>
                        <span className="badge badge-role" style={{ fontSize: 10.5 }}>
                          {comment.author?.role}
                        </span>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {formatRelativeTime(comment.created_at)}
                      </span>
                    </div>
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13.5 }}>
                      {comment.content}
                    </p>
                  </div>
                ))
              )}

              <form onSubmit={handleAddComment} style={{ display: 'grid', gap: 10, paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="Write a comment or status update…"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={posting || !commentText.trim()}
                  >
                    <Send size={14} /> {posting ? 'Posting…' : 'Post Comment'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <History size={16} /> Issue History ({issue.activities?.length || 0})
              </h3>
            </div>
            {!issue.activities || issue.activities.length === 0 ? (
              <EmptyState title="No history recorded" description="Changes to this issue will appear here." />
            ) : (
              <div className="activity-list">
                {issue.activities.map((act) => (
                  <div key={act.id} className="activity-item">
                    <Avatar user={act.user} size="sm" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13 }}>
                        <strong>{act.user?.full_name || 'System'}</strong>{' '}
                        <span style={{ color: 'var(--text-secondary)' }}>{act.description}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {formatRelativeTime(act.created_at)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Details</h3>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 16 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="detail-status">Status</label>
              <select
                id="detail-status"
                className="select"
                value={issue.status}
                onChange={(e) => handleStatusChange(e.target.value)}
              >
                {ISSUE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="detail-assignee">Assignee</label>
              <select
                id="detail-assignee"
                className="select"
                value={issue.assignee_id ? String(issue.assignee_id) : ''}
                onChange={(e) => handleAssigneeChange(e.target.value)}
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gap: 12, paddingTop: 10, borderTop: '1px solid var(--border-color)', fontSize: 13.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>Project</span>
                <Link to={`/projects/${issue.project_id}`} style={{ color: 'var(--brand)', fontWeight: 600 }}>
                  {issue.project?.key} — {issue.project?.name}
                </Link>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>Priority</span>
                <PriorityBadge priority={issue.priority} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>Type</span>
                <TypeBadge type={issue.issue_type} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>Due Date</span>
                <span style={{ color: issue.is_overdue ? '#be123c' : undefined, fontWeight: issue.is_overdue ? 600 : 400 }}>
                  {formatDate(issue.due_date)}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>Updated</span>
                <span>{formatRelativeTime(issue.updated_at)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
