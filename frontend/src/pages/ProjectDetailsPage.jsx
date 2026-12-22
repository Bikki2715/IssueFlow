import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Trash2, Plus, Calendar, UserPlus, X } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/constants';
import { Avatar, PriorityBadge, ProjectStatusBadge, StatusBadge, TypeBadge } from '../components/Badges';
import ProjectFormModal from '../components/ProjectFormModal';
import { EmptyState, ErrorAlert, LoadingState } from '../components/States';

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [project, setProject] = useState(null);
  const [issues, setIssues] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [projRes, issuesRes, usersRes] = await Promise.all([
        api.get(`/projects/${id}`),
        api.get('/issues', { params: { project_id: id, page_size: 50 } }),
        api.get('/users'),
      ]);
      setProject(projRes.data);
      setIssues(issuesRes.data.items);
      setAllUsers(usersRes.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const canManage =
    project &&
    (user?.role === 'Admin' ||
      (user?.role === 'Project Manager' &&
        (project.manager_id === user.id || project.created_by_id === user.id)));

  const handleDelete = async () => {
    if (!window.confirm(`Delete project "${project.name}" and all its issues?`)) return;
    try {
      await api.delete(`/projects/${project.id}`);
      showToast('Project deleted.', 'success');
      navigate('/projects');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleAddMember = async () => {
    if (!selectedUserId) return;
    try {
      await api.post(`/projects/${project.id}/members`, {
        user_id: Number(selectedUserId),
        member_role: 'Member',
      });
      setSelectedUserId('');
      showToast('Member added to project.', 'success');
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleRemoveMember = async (memberUserId) => {
    try {
      await api.delete(`/projects/${project.id}/members/${memberUserId}`);
      showToast('Member removed.', 'info');
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingState label="Loading project…" />;
  if (error) return <ErrorAlert message={error} />;
  if (!project) return null;

  const memberIds = new Set(project.members.map((m) => m.user_id));
  const availableUsers = allUsers.filter((u) => !memberIds.has(u.id));

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link to="/projects" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} /> Back to Projects
        </Link>
      </div>

      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span className="badge-key">{project.key}</span>
            <ProjectStatusBadge status={project.status} />
          </div>
          <h1>{project.name}</h1>
          <p className="page-subtitle">{project.description || 'No description provided.'}</p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/issues/new?project_id=${project.id}`} className="btn btn-primary btn-sm">
            <Plus size={15} /> New Issue
          </Link>
          {canManage && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditOpen(true)}>
                <Edit3 size={14} /> Edit
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>
                <Trash2 size={14} /> Delete
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid-stats">
        <div className="stat-card">
          <div>
            <div className="stat-label">Completion</div>
            <div className="stat-value">{project.stats.completion_rate}%</div>
          </div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Issues</div>
            <div className="stat-value">{project.stats.total_issues}</div>
          </div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Open / In Progress</div>
            <div className="stat-value">
              {project.stats.open_issues + project.stats.in_progress_issues}
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Overdue</div>
            <div className="stat-value" style={{ color: project.stats.overdue_issues > 0 ? '#e11d48' : undefined }}>
              {project.stats.overdue_issues}
            </div>
          </div>
        </div>
      </div>

      <div className="grid-detail">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Project Issues ({issues.length})</h3>
            <Link
              to={`/issues?project_id=${project.id}`}
              style={{ fontSize: 12.5, color: 'var(--brand)', fontWeight: 600 }}
            >
              Filter in Issues view
            </Link>
          </div>
          {issues.length === 0 ? (
            <EmptyState
              title="No issues in this project yet"
              description="Report a bug, feature, or task to start tracking work."
              action={
                <Link to={`/issues/new?project_id=${project.id}`} className="btn btn-primary btn-sm">
                  <Plus size={14} /> Create Issue
                </Link>
              }
            />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assignee</th>
                  </tr>
                </thead>
                <tbody>
                  {issues.map((issue) => (
                    <tr key={issue.id}>
                      <td>
                        <Link to={`/issues/${issue.id}`} className="badge-key">
                          {issue.issue_key}
                        </Link>
                      </td>
                      <td>
                        <Link to={`/issues/${issue.id}`} style={{ fontWeight: 600 }}>
                          {issue.title}
                        </Link>
                      </td>
                      <td><TypeBadge type={issue.issue_type} /></td>
                      <td><PriorityBadge priority={issue.priority} /></td>
                      <td><StatusBadge status={issue.status} /></td>
                      <td>
                        {issue.assignee ? (
                          <span className="user-chip">
                            <Avatar user={issue.assignee} size="sm" />
                            <span>{issue.assignee.full_name}</span>
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Schedule & Ownership</h3>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 12, fontSize: 13.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Manager</span>
                <strong>{project.manager?.full_name || 'Unassigned'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Calendar size={14} /> Start Date
                </span>
                <span>{formatDate(project.start_date)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Calendar size={14} /> Deadline
                </span>
                <span>{formatDate(project.end_date)}</span>
              </div>
              <div style={{ marginTop: 4 }}>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${project.stats.completion_rate}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Team Members ({project.members.length})</h3>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 10 }}>
              {project.members.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div className="user-chip">
                    <Avatar user={m.user} size="sm" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{m.user.full_name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{m.user.role}</div>
                    </div>
                  </div>
                  {canManage && m.user_id !== project.manager_id && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 28, height: 28 }}
                      onClick={() => handleRemoveMember(m.user_id)}
                      title="Remove member"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}

              {canManage && availableUsers.length > 0 && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
                  <select
                    className="select"
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    style={{ fontSize: 13, padding: '6px 10px' }}
                  >
                    <option value="">Add member…</option>
                    {availableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleAddMember}
                    disabled={!selectedUserId}
                  >
                    <UserPlus size={14} /> Add
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ProjectFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          showToast('Project updated.', 'success');
          loadData();
        }}
        project={project}
        users={allUsers}
      />
    </div>
  );
}
