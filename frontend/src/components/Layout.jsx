import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CircleDot,
  Bell,
  UserCircle,
  Users,
  LogOut,
  Menu,
  X,
  Plus,
  Layers,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Badges';

const PAGE_TITLES = [
  { match: '/dashboard', title: 'Dashboard' },
  { match: '/projects/', title: 'Project Details' },
  { match: '/projects', title: 'Projects' },
  { match: '/issues/new', title: 'Create Issue' },
  { match: '/issues/', title: 'Issue Details' },
  { match: '/issues', title: 'Issues' },
  { match: '/notifications', title: 'Notifications' },
  { match: '/profile', title: 'Profile' },
  { match: '/admin/users', title: 'User Management' },
];

export default function Layout() {
  const { user, logout, unreadCount } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const currentTitle =
    PAGE_TITLES.find((item) => location.pathname.startsWith(item.match))?.title ||
    'IssueFlow';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={closeSidebar}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Layers size={19} />
          </div>
          <div>
            <span className="brand-name">IssueFlow</span>
            <span className="brand-tag">Project & Issue Suite</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu-btn"
            style={{ marginLeft: 'auto', color: '#cbd5e1' }}
            onClick={closeSidebar}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <span className="sidebar-section-label">Workspace</span>
          <NavLink to="/dashboard" className="nav-link" onClick={closeSidebar}>
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/projects" className="nav-link" onClick={closeSidebar}>
            <FolderKanban size={18} />
            <span>Projects</span>
          </NavLink>
          <NavLink to="/issues" className="nav-link" onClick={closeSidebar}>
            <CircleDot size={18} />
            <span>Issues</span>
          </NavLink>
          <NavLink to="/notifications" className="nav-link" onClick={closeSidebar}>
            <Bell size={18} />
            <span>Notifications</span>
            {unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
          </NavLink>

          <span className="sidebar-section-label">Account</span>
          <NavLink to="/profile" className="nav-link" onClick={closeSidebar}>
            <UserCircle size={18} />
            <span>Profile</span>
          </NavLink>
          {user?.role === 'Admin' && (
            <NavLink to="/admin/users" className="nav-link" onClick={closeSidebar}>
              <Users size={18} />
              <span>User Management</span>
            </NavLink>
          )}
        </nav>

        <div className="sidebar-footer">
          <Avatar user={user} />
          <div className="sidebar-user-meta">
            <div className="sidebar-user-name">{user?.full_name}</div>
            <div className="sidebar-user-role">{user?.role}</div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ color: '#94a3b8' }}
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <h2 className="topbar-title">{currentTitle}</h2>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate('/issues/new')}
            >
              <Plus size={15} />
              New Issue
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              style={{ position: 'relative' }}
              onClick={() => navigate('/notifications')}
              aria-label="Notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 7,
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#e11d48',
                    border: '1.5px solid #fff',
                  }}
                />
              )}
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
