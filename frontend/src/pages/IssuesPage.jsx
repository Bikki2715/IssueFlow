import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  MessageSquare,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  ISSUE_TYPES,
  formatDate,
} from '../utils/constants';
import { Avatar, PriorityBadge, StatusBadge, TypeBadge } from '../components/Badges';
import { EmptyState, ErrorAlert, LoadingState } from '../components/States';

export default function IssuesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [data, setData] = useState({ items: [], total: 0, page: 1, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const search = searchParams.get('search') || '';
  const projectId = searchParams.get('project_id') || '';
  const assigneeId = searchParams.get('assignee_id') || '';
  const status = searchParams.get('status') || '';
  const priority = searchParams.get('priority') || '';
  const issueType = searchParams.get('issue_type') || '';
  const overdueOnly = searchParams.get('overdue_only') === 'true';
  const sortBy = searchParams.get('sort_by') || 'created_at';
  const sortDir = searchParams.get('sort_dir') || 'desc';
  const page = Number(searchParams.get('page') || '1');

  const updateParam = (key, value, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    if (value === '' || value === false || value == null) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
    if (resetPage) next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSearchParams({}, { replace: true });
  };

  useEffect(() => {
    Promise.all([api.get('/projects'), api.get('/users')])
      .then(([projRes, usersRes]) => {
        setProjects(projRes.data);
        setUsers(usersRes.data);
      })
      .catch(() => {});
  }, []);

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        page_size: 10,
        sort_by: sortBy,
        sort_dir: sortDir,
      };
      if (search.trim()) params.search = search.trim();
      if (projectId) params.project_id = projectId;
      if (assigneeId) params.assignee_id = assigneeId;
      if (status) params.status = status;
      if (priority) params.priority = priority;
      if (issueType) params.issue_type = issueType;
      if (overdueOnly) params.overdue_only = true;

      const res = await api.get('/issues', { params });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, projectId, assigneeId, status, priority, issueType, overdueOnly, sortBy, sortDir, page]);

  useEffect(() => {
    const timer = window.setTimeout(loadIssues, 160);
    return () => window.clearTimeout(timer);
  }, [loadIssues]);

  const hasFilters = Boolean(
    search || projectId || assigneeId || status || priority || issueType || overdueOnly
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Issues</h1>
          <p className="page-subtitle">
            Search, filter, prioritize, and track every bug, feature, and task across projects.
          </p>
        </div>
        <Link to="/issues/new" className="btn btn-primary">
          <Plus size={16} /> Create Issue
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-input-wrap">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search by issue title or key…"
              value={search}
              onChange={(e) => updateParam('search', e.target.value)}
            />
          </div>

          <select
            className="select"
            value={projectId}
            onChange={(e) => updateParam('project_id', e.target.value)}
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.key} — {p.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={status}
            onChange={(e) => updateParam('status', e.target.value)}
          >
            <option value="">All Statuses</option>
            {ISSUE_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            className="select"
            value={priority}
            onChange={(e) => updateParam('priority', e.target.value)}
          >
            <option value="">All Priorities</option>
            {ISSUE_PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            className="select"
            value={issueType}
            onChange={(e) => updateParam('issue_type', e.target.value)}
          >
            <option value="">All Types</option>
            {ISSUE_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            className="select"
            value={assigneeId}
            onChange={(e) => updateParam('assignee_id', e.target.value)}
          >
            <option value="">Any Assignee</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.full_name}</option>
            ))}
          </select>

          <select
            className="select"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split(':');
              const next = new URLSearchParams(searchParams);
              next.set('sort_by', field);
              next.set('sort_dir', dir);
              next.set('page', '1');
              setSearchParams(next, { replace: true });
            }}
          >
            <option value="created_at:desc">Newest first</option>
            <option value="created_at:asc">Oldest first</option>
            <option value="due_date:asc">Due date (soonest)</option>
            <option value="due_date:desc">Due date (latest)</option>
            <option value="priority:desc">Highest priority</option>
          </select>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => updateParam('overdue_only', e.target.checked)}
            />
            Overdue only
          </label>

          {hasFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
              <RotateCcw size={14} /> Reset
            </button>
          )}
        </div>

        {error && (
          <div style={{ padding: 16 }}>
            <ErrorAlert message={error} />
          </div>
        )}

        {loading ? (
          <LoadingState label="Loading issues…" />
        ) : data.items.length === 0 ? (
          <EmptyState
            title="No matching issues"
            description={
              hasFilters
                ? 'Try clearing one or more filters to broaden your results.'
                : 'Create your first issue to start tracking work.'
            }
            action={
              hasFilters ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                  Clear Filters
                </button>
              ) : (
                <Link to="/issues/new" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Create Issue
                </Link>
              )
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Title</th>
                    <th>Project</th>
                    <th>Type</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assignee</th>
                    <th>Due Date</th>
                    <th style={{ textAlign: 'right' }}>Comments</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((issue) => (
                    <tr key={issue.id}>
                      <td>
                        <Link to={`/issues/${issue.id}`} className="badge-key">
                          {issue.issue_key}
                        </Link>
                      </td>
                      <td style={{ minWidth: 220 }}>
                        <Link to={`/issues/${issue.id}`} style={{ fontWeight: 600 }}>
                          {issue.title}
                        </Link>
                        {issue.is_overdue && (
                          <span className="badge badge-overdue" style={{ marginLeft: 8 }}>
                            <AlertTriangle size={11} /> Overdue
                          </span>
                        )}
                      </td>
                      <td>
                        <Link
                          to={`/projects/${issue.project_id}`}
                          style={{ color: 'var(--text-secondary)', fontSize: 13 }}
                        >
                          {issue.project?.name || '—'}
                        </Link>
                      </td>
                      <td><TypeBadge type={issue.issue_type} /></td>
                      <td><PriorityBadge priority={issue.priority} /></td>
                      <td><StatusBadge status={issue.status} /></td>
                      <td>
                        {issue.assignee ? (
                          <span className="user-chip">
                            <Avatar user={issue.assignee} size="sm" />
                            <span style={{ fontSize: 13 }}>{issue.assignee.full_name}</span>
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Unassigned</span>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 13, color: issue.is_overdue ? '#be123c' : 'var(--text-secondary)' }}>
                        {formatDate(issue.due_date)}
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: 13 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <MessageSquare size={14} /> {issue.comments_count}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span>
                Showing page <strong>{data.page}</strong> of <strong>{data.total_pages}</strong> ({data.total} total issues)
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={data.page <= 1}
                  onClick={() => updateParam('page', data.page - 1, false)}
                >
                  <ChevronLeft size={14} /> Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={data.page >= data.total_pages}
                  onClick={() => updateParam('page', data.page + 1, false)}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
