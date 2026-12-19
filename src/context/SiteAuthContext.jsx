import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { getToken, removeToken, setToken } from '../api';

const SiteAuthContext = createContext(null);

function pickClient(payload) {
  return payload?.client || payload?.data?.client || payload?.data || null;
}

export function SiteAuthProvider({ children }) {
  const [client, setClient] = useState(null);
  const [token, setAuthToken] = useState(() => getToken());
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  const hydrate = useCallback(async () => {
    if (!getToken()) {
      setClient(null);
      setAuthToken('');
      setLoading(false);
      return null;
    }
    try {
      const response = await api.get('/auth/me');
      const next = pickClient(response);
      setClient(next);
      return next;
    } catch {
      removeToken();
      setAuthToken('');
      setClient(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const login = useCallback(async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    const nextToken = response?.token || response?.data?.token;
    if (nextToken) {
      setToken(nextToken);
      setAuthToken(nextToken);
    }
    const nextClient = pickClient(response);
    setClient(nextClient);
    setLoading(false);
    return nextClient;
  }, []);

  const register = useCallback(async (payload) => {
    const response = await api.post('/auth/register', payload);
    const nextToken = response?.token || response?.data?.token;
    if (nextToken) {
      setToken(nextToken);
      setAuthToken(nextToken);
    }
    const nextClient = pickClient(response);
    setClient(nextClient);
    setLoading(false);
    return nextClient;
  }, []);

  const logout = useCallback(() => {
    removeToken();
    setAuthToken('');
    setClient(null);
  }, []);

  const value = useMemo(
    () => ({
      client,
      token,
      loading,
      isAuthenticated: Boolean(token && client),
      isAdmin: String(client?.role || '').toLowerCase() === 'admin',
      login,
      register,
      logout,
      refresh: hydrate,
    }),
    [client, token, loading, login, register, logout, hydrate],
  );

  return <SiteAuthContext.Provider value={value}>{children}</SiteAuthContext.Provider>;
}

export function useSiteAuth() {
  const context = useContext(SiteAuthContext);
  if (!context) throw new Error('useSiteAuth must be used inside SiteAuthProvider');
  return context;
}

export default SiteAuthContext;
