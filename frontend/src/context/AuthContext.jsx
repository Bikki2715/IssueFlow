import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('issueflow_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('issueflow_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('issueflow_token')));
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    if (!localStorage.getItem('issueflow_token')) {
      setUnreadCount(0);
      return;
    }
    try {
      const { data } = await api.get('/notifications', { params: { unread_only: true, limit: 1 } });
      setUnreadCount(data.unread_count || 0);
    } catch {
      // Ignore silent polling failure
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem('issueflow_token');
    if (!storedToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data);
      localStorage.setItem('issueflow_user', JSON.stringify(data));
      await refreshUnreadCount();
    } catch {
      localStorage.removeItem('issueflow_token');
      localStorage.removeItem('issueflow_user');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('issueflow_token', data.access_token);
    localStorage.setItem('issueflow_user', JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
    await refreshUnreadCount();
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('issueflow_token', data.access_token);
    localStorage.setItem('issueflow_user', JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
    await refreshUnreadCount();
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('issueflow_token');
    localStorage.removeItem('issueflow_user');
    setToken(null);
    setUser(null);
    setUnreadCount(0);
  };

  const updateCurrentUser = (updated) => {
    setUser(updated);
    localStorage.setItem('issueflow_user', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        unreadCount,
        setUnreadCount,
        refreshUnreadCount,
        refreshUser,
        login,
        register,
        logout,
        updateCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
