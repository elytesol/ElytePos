import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearToken, getStoredUser, getToken, setStoredUser, setToken } from '../api';

const AuthContext = createContext(null);

// /auth/login and /auth/me return the user at the top level, unlike most endpoints.
function extractUser(response) {
  return response?.data?.user || response?.user || null;
}

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => getToken());
  const [user, setUserState] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  const applySession = useCallback((nextToken, nextUser) => {
    setToken(nextToken || null);
    setTokenState(nextToken || null);
    setStoredUser(nextUser || null);
    setUserState(nextUser || null);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    api.get('/auth/me')
      .then((res) => {
        if (!active) return;
        const nextUser = extractUser(res);
        setUserState(nextUser);
        setStoredUser(nextUser);
      })
      .catch(() => {
        if (!active) return;
        clearToken();
        setTokenState(null);
        setUserState(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    const onUnauthorized = () => {
      clearToken();
      setTokenState(null);
      setUserState(null);
      setLoading(false);
    };
    window.addEventListener('elytepos:unauthorized', onUnauthorized);
    return () => window.removeEventListener('elytepos:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    const nextUser = extractUser(res);
    applySession(res.token || res.data?.token, nextUser);
    return nextUser;
  }, [applySession]);

  const logout = useCallback(() => {
    applySession(null, null);
  }, [applySession]);

  const refresh = useCallback(async () => {
    if (!getToken()) return null;
    const res = await api.get('/auth/me');
    const nextUser = extractUser(res);
    setUserState(nextUser);
    setStoredUser(nextUser);
    return nextUser;
  }, []);

  const has = useCallback((permission) => {
    if (!user) return false;
    const permissions = user.permissions || [];
    return permissions.includes('*') || permissions.includes(permission);
  }, [user]);

  const value = useMemo(
    () => ({ user, token, loading, login, logout, refresh, has }),
    [user, token, loading, login, logout, refresh, has]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
