import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, FolderKanban, Calendar, Users, ArrowRight } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PROJECT_STATUSES, formatDate } from '../utils/constants';
import { Avatar, ProjectStatusBadge } from '../components/Badges';
import ProjectFormModal from '../components/ProjectFormModal';
import { EmptyState, ErrorAlert, LoadingState } from '../components/States';

export default function ProjectsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canCreate = user?.role === 'Admin' || user?.role === 'Project Manager';

  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      const [projRes, usersRes] = await Promise.all([
        api.get('/projects', { params }),
        api.get('/users'),
      ]);
      setProjects(projRes.data);
      setUsers(usersRes.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(loadProjects, 180);
    return () => window.clearTimeout(timer);
  }, [loadProjects]);

  const handleSaved = (created) => {
    showToast(`Project ${created.key} created.`, 'success');
    loadProjects();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p className="page-subtitle">
            Organize teams, track deadlines, and monitor completion across initiatives.
          </p>
        </div>
        {canCreate && (
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} />
            New Project
          </button>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="toolbar" style={{ borderBottom: 'none' }}>
          <div className="search-input-wrap">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search projects by name or key…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <ErrorAlert message={error} />

      {loading ? (
        <LoadingState label="Loading projects…" />
      ) : projects.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<FolderKanban size={40} />}
            title="No projects found"
            description={
              canCreate
                ? 'Create a project to organize issues and collaborate with your team.'
                : 'No projects match your current filter.'
            }
            action={
              canCreate && (
                <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                  <Plus size={15} /> Create Project
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid-projects">
          {projects.map((p) => (
            <div key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="card-body" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className="badge-key">{p.key}</span>
                  <ProjectStatusBadge status={p.status} />
                </div>

                <div>
                  <Link
                    to={`/projects/${p.id}`}
                    style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}
                  >
                    {p.name}
                  </Link>
                  <p
                    style={{
                      margin: '5px 0 0',
                      fontSize: 13,
                      color: 'var(--text-muted)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {p.description || 'No description provided.'}
                  </p>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                      Progress ({p.stats.resolved_issues + p.stats.closed_issues}/{p.stats.total_issues} done)
                    </span>
                    <span style={{ fontWeight: 700 }}>{p.stats.completion_rate}%</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${p.stats.completion_rate}%` }} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Users size={14} /> {p.members.length} members
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Calendar size={14} /> {p.end_date ? formatDate(p.end_date) : 'No deadline'}
                  </span>
                </div>

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 12,
                    borderTop: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div className="user-chip">
                    <Avatar user={p.manager} size="sm" />
                    <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {p.manager?.full_name || 'Unassigned'}
                    </span>
                  </div>
                  <Link
                    to={`/projects/${p.id}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: 'var(--brand)',
                    }}
                  >
                    Open <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ProjectFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
        users={users}
      />
    </div>
  );
}
