import { Bug, Sparkles, CheckSquare, TrendingUp } from 'lucide-react';
import { getInitials, toSlug } from '../utils/constants';

export function StatusBadge({ status }) {
  return <span className={`badge badge-status-${toSlug(status)}`}>{status}</span>;
}

export function PriorityBadge({ priority }) {
  return <span className={`badge badge-priority-${toSlug(priority)}`}>{priority}</span>;
}

export function ProjectStatusBadge({ status }) {
  return <span className={`badge badge-project-${toSlug(status)}`}>{status}</span>;
}

export function TypeBadge({ type }) {
  const icons = {
    Bug: <Bug size={12} />,
    Feature: <Sparkles size={12} />,
    Task: <CheckSquare size={12} />,
    Improvement: <TrendingUp size={12} />,
  };
  const colors = {
    Bug: { bg: '#fff1f2', color: '#be123c', border: '#fecdd3' },
    Feature: { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
    Task: { bg: '#f8fafc', color: '#334155', border: '#cbd5e1' },
    Improvement: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  };
  const style = colors[type] || colors.Task;
  return (
    <span
      className="badge"
      style={{ background: style.bg, color: style.color, borderColor: style.border }}
    >
      {icons[type]}
      {type}
    </span>
  );
}

export function Avatar({ user, size = 'md' }) {
  const sizeClass = size === 'sm' ? 'avatar-sm' : size === 'lg' ? 'avatar-lg' : '';
  return (
    <span
      className={`avatar ${sizeClass}`}
      style={{ backgroundColor: user?.avatar_color || '#4f46e5' }}
      title={user?.full_name || 'User'}
    >
      {getInitials(user?.full_name)}
    </span>
  );
}
