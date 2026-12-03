import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { disconnectSocket } from '../api/socketClient';
import {
  clearAuthSession,
  getAuthToken,
  getStoredUser,
  saveAuthSession,
  updateStoredUser,
} from '../utils/authStorage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    clearAuthSession();
    disconnectSocket();
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await axiosClient.get('/auth/me');
      setUser(res.data);
      updateStoredUser(res.data);
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshMe();
    const handleUnauthorized = () => setUser(null);
    const handleSyncAuth = () => {
      refreshMe();
    };
    window.addEventListener('educlass:unauthorized', handleUnauthorized);
    window.addEventListener('educlass:sync-auth', handleSyncAuth);
    window.addEventListener('focus', handleSyncAuth);
    return () => {
      window.removeEventListener('educlass:unauthorized', handleUnauthorized);
      window.removeEventListener('educlass:sync-auth', handleSyncAuth);
      window.removeEventListener('focus', handleSyncAuth);
    };
  }, [refreshMe]);

  const login = async (email, password) => {
    const res = await axiosClient.post('/auth/login', { email, password });
    disconnectSocket();
    saveAuthSession(res.data.token, res.data.user);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await axiosClient.post('/auth/register', payload);
    disconnectSocket();
    saveAuthSession(res.data.token, res.data.user);
    setUser(res.data.user);
    return res.data.user;
  };

  const updateProfile = async (payload) => {
    const res = await axiosClient.put('/auth/profile', payload);
    updateStoredUser(res.data);
    setUser(res.data);
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        updateProfile,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  return ctx;
};
