import { useEffect, useState } from 'react';
import Modal from './Modal';
import { ErrorAlert } from './States';
import { PROJECT_STATUSES } from '../utils/constants';
import api, { getErrorMessage } from '../services/api';

export default function ProjectFormModal({ isOpen, onClose, onSaved, project, users = [] }) {
  const isEdit = Boolean(project);
  const [form, setForm] = useState({
    key: '',
    name: '',
    description: '',
    start_date: '',
    end_date: '',
    status: 'Active',
    manager_id: '',
    member_ids: [],
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (project) {
      setForm({
        key: project.key || '',
        name: project.name || '',
        description: project.description || '',
        start_date: project.start_date || '',
        end_date: project.end_date || '',
        status: project.status || 'Active',
        manager_id: project.manager_id ? String(project.manager_id) : '',
        member_ids: (project.members || []).map((m) => m.user_id),
      });
    } else {
      setForm({
        key: '',
        name: '',
        description: '',
        start_date: '',
        end_date: '',
        status: 'Active',
        manager_id: '',
        member_ids: [],
      });
    }
  }, [isOpen, project]);

  const toggleMember = (uid) => {
    setForm((prev) => ({
      ...prev,
      member_ids: prev.member_ids.includes(uid)
        ? prev.member_ids.filter((id) => id !== uid)
        : [...prev.member_ids, uid],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        status: form.status,
        manager_id: form.manager_id ? Number(form.manager_id) : null,
        member_ids: form.member_ids,
      };
      let response;
      if (isEdit) {
        response = await api.put(`/projects/${project.id}`, payload);
      } else {
        response = await api.post('/projects', {
          ...payload,
          key: form.key.trim().toUpperCase(),
        });
      }
      onSaved(response.data);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Project — ${project.key}` : 'Create New Project'}
      maxWidth={620}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="project-form" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Project'}
          </button>
        </>
      }
    >
      <form id="project-form" onSubmit={handleSubmit} className="form-grid">
        {error && (
          <div className="form-group full">
            <ErrorAlert message={error} />
          </div>
        )}

        {!isEdit && (
          <div className="form-group">
            <label className="form-label" htmlFor="proj-key">Project Key *</label>
            <input
              id="proj-key"
              className="input"
              required
              minLength={2}
              maxLength={12}
              placeholder="e.g. IFW"
              value={form.key}
              onChange={(e) => setForm({ ...form, key: e.target.value.toUpperCase() })}
            />
            <span className="form-hint">Alphanumeric prefix for issue IDs</span>
          </div>
        )}

        <div className={`form-group ${isEdit ? 'full' : ''}`}>
          <label className="form-label" htmlFor="proj-name">Project Name *</label>
          <input
            id="proj-name"
            className="input"
            required
            minLength={2}
            placeholder="e.g. Customer Portal Redesign"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>

        <div className="form-group full">
          <label className="form-label" htmlFor="proj-desc">Description</label>
          <textarea
            id="proj-desc"
            className="textarea"
            rows={3}
            placeholder="Describe goals, scope, and deliverables…"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="proj-status">Status</label>
          <select
            id="proj-status"
            className="select"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="proj-manager">Project Manager</label>
          <select
            id="proj-manager"
            className="select"
            value={form.manager_id}
            onChange={(e) => setForm({ ...form, manager_id: e.target.value })}
          >
            <option value="">Default (You)</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.full_name} ({u.role})
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="proj-start">Start Date</label>
          <input
            id="proj-start"
            type="date"
            className="input"
            value={form.start_date}
            onChange={(e) => setForm({ ...form, start_date: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="proj-end">End Date / Deadline</label>
          <input
            id="proj-end"
            type="date"
            className="input"
            value={form.end_date}
            onChange={(e) => setForm({ ...form, end_date: e.target.value })}
          />
        </div>

        <div className="form-group full">
          <label className="form-label">Project Members</label>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: 8,
              maxHeight: 150,
              overflowY: 'auto',
              padding: 10,
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface-muted)',
            }}
          >
            {users.map((u) => (
              <label
                key={u.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={form.member_ids.includes(u.id)}
                  onChange={() => toggleMember(u.id)}
                />
                <span>{u.full_name}</span>
              </label>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
