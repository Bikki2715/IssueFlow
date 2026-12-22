import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  CircleDot,
  Clock,
  CheckCircle2,
  Archive,
  AlertTriangle,
  Plus,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { PRIORITY_COLORS, STATUS_COLORS, formatRelativeTime } from '../utils/constants';
import { Avatar } from '../components/Badges';
import { EmptyState, ErrorAlert, LoadingState } from '../components/States';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [statsRes, actRes] = await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/dashboard/activity', { params: { limit: 12 } }),
        ]);
        if (active) {
          setStats(statsRes.data);
          setActivities(actRes.data);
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
  }, []);

  if (loading) return <LoadingState label="Loading dashboard metrics…" />;
  if (error) return <ErrorAlert message={error} />;
  if (!stats) return null;

  const statCards = [
    {
      label: 'Total Projects',
      value: stats.total_projects,
      icon: <FolderKanban size={19} />,
      bg: '#eef2ff',
      color: '#4f46e5',
      to: '/projects',
    },
    {
      label: 'Total Issues',
      value: stats.total_issues,
      icon: <CircleDot size={19} />,
      bg: '#f0f9ff',
      color: '#0284c7',
      to: '/issues',
    },
    {
      label: 'Open Issues',
      value: stats.open_issues,
      icon: <CircleDot size={19} />,
      bg: '#eff6ff',
      color: '#2563eb',
      to: '/issues?status=Open',
    },
    {
      label: 'In Progress',
      value: stats.in_progress_issues + stats.in_review_issues,
      icon: <Clock size={19} />,
      bg: '#fffbeb',
      color: '#d97706',
      to: '/issues?status=In+Progress',
    },
    {
      label: 'Resolved',
      value: stats.resolved_issues,
      icon: <CheckCircle2 size={19} />,
      bg: '#ecfdf5',
      color: '#059669',
      to: '/issues?status=Resolved',
    },
    {
      label: 'Closed',
      value: stats.closed_issues,
      icon: <Archive size={19} />,
      bg: '#f1f5f9',
      color: '#475569',
      to: '/issues?status=Closed',
    },
    {
      label: 'Overdue Issues',
      value: stats.overdue_issues,
      icon: <AlertTriangle size={19} />,
      bg: '#fff1f2',
      color: '#e11d48',
      to: '/issues?overdue_only=true',
    },
  ];

  const priorityData = stats.priority_distribution.filter((d) => d.value > 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Workspace Overview</h1>
          <p className="page-subtitle">
            Track project progress, issue distribution, and recent team activity.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/projects" className="btn btn-secondary">
            View Projects
          </Link>
          <Link to="/issues/new" className="btn btn-primary">
            <Plus size={16} />
            Create Issue
          </Link>
        </div>
      </div>

      <div className="grid-stats">
        {statCards.map((card) => (
          <Link to={card.to} key={card.label} className="stat-card">
            <div>
              <div className="stat-label">{card.label}</div>
              <div className="stat-value" style={{ color: card.label === 'Overdue Issues' && card.value > 0 ? '#e11d48' : undefined }}>
                {card.value}
              </div>
            </div>
            <div className="stat-icon" style={{ background: card.bg, color: card.color }}>
              {card.icon}
            </div>
          </Link>
        ))}
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Issue Priority Distribution</h3>
          </div>
          <div className="card-body" style={{ height: 290 }}>
            {priorityData.length === 0 ? (
              <EmptyState title="No issues yet" description="Create an issue to see priority analytics." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {priorityData.map((entry) => (
                      <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name] || '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={32} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Issue Status Breakdown</h3>
          </div>
          <div className="card-body" style={{ height: 290 }}>
            {stats.total_issues === 0 ? (
              <EmptyState title="No issues yet" description="Status metrics will appear once issues are created." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.status_distribution} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {stats.status_distribution.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#4f46e5'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="grid-detail">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Project Progress</h3>
            <Link to="/projects" style={{ fontSize: 12.5, color: 'var(--brand)', fontWeight: 600 }}>
              Manage all
            </Link>
          </div>
          <div className="card-body">
            {stats.project_progress.length === 0 ? (
              <EmptyState title="No projects yet" description="Create your first project to track progress here." />
            ) : (
              <>
                <div style={{ height: 230, marginBottom: 18 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.project_progress}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="project_key" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="open_issues" name="Open" stackId="a" fill="#3b82f6" />
                      <Bar dataKey="in_progress_issues" name="In Progress" stackId="a" fill="#f59e0b" />
                      <Bar dataKey="resolved_issues" name="Resolved" stackId="a" fill="#10b981" />
                      <Bar dataKey="closed_issues" name="Closed" stackId="a" fill="#64748b" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div style={{ display: 'grid', gap: 14 }}>
                  {stats.project_progress.map((p) => (
                    <div key={p.project_id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, gap: 10 }}>
                        <Link
                          to={`/projects/${p.project_id}`}
                          style={{ fontWeight: 600, fontSize: 13.5 }}
                        >
                          <span className="badge-key" style={{ marginRight: 8 }}>{p.project_key}</span>
                          {p.project_name}
                        </Link>
                        <span style={{ fontSize: 12.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {p.completion_rate}% ({p.resolved_issues + p.closed_issues}/{p.total_issues})
                        </span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${p.completion_rate}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Activity size={16} />
              Recent Activity
            </h3>
          </div>
          {activities.length === 0 ? (
            <EmptyState title="No activity yet" description="Actions on projects and issues will show here." />
          ) : (
            <div className="activity-list">
              {activities.map((item) => (
                <div key={item.id} className="activity-item">
                  <Avatar user={item.user} size="sm" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                      <strong>{item.user?.full_name || 'System'}</strong>{' '}
                      <span style={{ color: 'var(--text-secondary)' }}>{item.description}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {formatRelativeTime(item.created_at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
