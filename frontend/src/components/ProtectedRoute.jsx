import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="loading-state" style={{ minHeight: '100vh' }}>
        <div className="spinner" />
        <span>Loading IssueFlow…</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && roles.length > 0 && !roles.includes(user?.role)) {
    return (
      <div className="page-content">
        <div className="card">
          <div className="empty-state">
            <h3>Access Restricted</h3>
            <p>You need {roles.join(' or ')} permissions to view this page.</p>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
