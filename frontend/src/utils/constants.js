export const USER_ROLES = ['Admin', 'Project Manager', 'Developer', 'Tester'];

export const PROJECT_STATUSES = [
  'Planning',
  'Active',
  'On Hold',
  'Completed',
  'Archived',
];

export const ISSUE_TYPES = ['Bug', 'Feature', 'Task', 'Improvement'];

export const ISSUE_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];

export const ISSUE_STATUSES = [
  'Open',
  'In Progress',
  'In Review',
  'Resolved',
  'Closed',
];

export const PRIORITY_COLORS = {
  Critical: '#e11d48',
  High: '#ea580c',
  Medium: '#d97706',
  Low: '#16a34a',
};

export const STATUS_COLORS = {
  Open: '#2563eb',
  'In Progress': '#d97706',
  'In Review': '#7c3aed',
  Resolved: '#059669',
  Closed: '#64748b',
};

export function toSlug(value = '') {
  return String(value).toLowerCase().replace(/\s+/g, '-');
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeTime(value) {
  if (!value) return '';
  const hasZone = /[Zz]|[+-]\d{2}:\d{2}$/.test(value);
  const date = new Date(hasZone ? value : `${value}Z`);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(value);
}
