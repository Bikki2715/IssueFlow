import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES } from '../utils/constants';
import { ErrorAlert, LoadingState } from '../components/States';

export default function IssueFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    project_id: searchParams.get('project_id') || '',
    issue_type: 'Task',
    priority: 'Medium',
    status: 'Open',
    assignee_id: '',
    due_date: '',
  });

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const requests = [api.get('/projects'), api.get('/users')];
        if (isEdit) requests.push(api.get(`/issues/${id}`));
        const [projRes, usersRes, issueRes] = await Promise.all(requests);
        if (!active) return;

        setProjects(projRes.data);
        setUsers(usersRes.data);

        if (isEdit && issueRes) {
          const item = issueRes.data;
          setForm({
            title: item.title || '',
            description: item.description || '',
            project_id: String(item.project_id),
            issue_type: item.issue_type,
            priority: item.priority,
            status: item.status,
            assignee_id: item.assignee_id ? String(item.assignee_id) : '',
            due_date: item.due_date || '',
          });
        } else if (!searchParams.get('project_id') && projRes.data.length > 0) {
          setForm((prev) => ({ ...prev, project_id: String(projRes.data[0].id) }));
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isEdit, searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.project_id) {
      setError('Please select a project.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        project_id: Number(form.project_id),
        issue_type: form.issue_type,
        priority: form.priority,
        status: form.status,
        assignee_id: form.assignee_id ? Number(form.assignee_id) : null,
        due_date: form.due_date || null,
      };
      const res = isEdit
        ? await api.put(`/issues/${id}`, payload)
        : await api.post('/issues', payload);

      showToast(
        isEdit
          ? `Issue ${res.data.issue_key} updated.`
          : `Issue ${res.data.issue_key} created.`,
        'success'
      );
      navigate(`/issues/${res.data.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label={isEdit ? 'Loading issue…' : 'Preparing form…'} />;

  return (
    <div style={{ maxWidth: 820 }}>
      <div style={{ marginBottom: 14 }}>
        <Link to={isEdit ? `/issues/${id}` : '/issues'} className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} /> {isEdit ? 'Back to Issue' : 'Back to Issues'}
        </Link>
      </div>

      <div className="page-header">
        <div>
          <h1>{isEdit ? 'Edit Issue' : 'Create New Issue'}</h1>
          <p className="page-subtitle">
            {isEdit
              ? 'Update details, priority, status, assignee, or deadline.'
              : 'Capture a bug, feature request, task, or improvement.'}
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <form onSubmit={handleSubmit} className="form-grid">
            {error && (
              <div className="form-group full">
                <ErrorAlert message={error} />
              </div>
            )}

            <div className="form-group full">
              <label className="form-label" htmlFor="issue-title">Title *</label>
              <input
                id="issue-title"
                className="input"
                required
                minLength={3}
                maxLength={220}
                placeholder="Brief summary of the issue…"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="form-group full">
              <label className="form-label" htmlFor="issue-desc">Description</label>
              <textarea
                id="issue-desc"
                className="textarea"
                rows={5}
                placeholder="Steps to reproduce, expected behavior, acceptance criteria…"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="issue-project">Project *</label>
              <select
                id="issue-project"
                className="select"
                required
                value={form.project_id}
                onChange={(e) => setForm({ ...form, project_id: e.target.value })}
              >
                <option value="">Select a project…</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.key} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="issue-type">Issue Type</label>
              <select
                id="issue-type"
                className="select"
                value={form.issue_type}
                onChange={(e) => setForm({ ...form, issue_type: e.target.value })}
              >
                {ISSUE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="issue-priority">Priority</label>
              <select
                id="issue-priority"
                className="select"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                {ISSUE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="issue-status">Status</label>
              <select
                id="issue-status"
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {ISSUE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="issue-assignee">Assignee</label>
              <select
                id="issue-assignee"
                className="select"
                value={form.assignee_id}
                onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="issue-due">Due Date</label>
              <input
                id="issue-due"
                type="date"
                className="input"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
            </div>

            <div
              className="form-group full"
              style={{
                flexDirection: 'row',
                justifyContent: 'flex-end',
                gap: 10,
                paddingTop: 12,
                borderTop: '1px solid var(--border-color)',
              }}
            >
              <Link to={isEdit ? `/issues/${id}` : '/issues'} className="btn btn-secondary">
                Cancel
              </Link>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Save size={15} /> {submitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Issue'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
