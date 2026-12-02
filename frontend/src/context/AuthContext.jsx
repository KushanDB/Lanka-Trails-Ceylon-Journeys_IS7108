// Keeps track of the signed-in user for the whole app.
//
// The JWT from the backend is kept in sessionStorage: it survives a page
// refresh but is removed when the browser tab is closed. (Any script on the
// page could read it, so the app never renders untrusted HTML; React escapes
// all text by default.)
// The frontend only HIDES admin pages from customers. The real protection is
// the backend, which checks the token and role on every request.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from '../services/api';

const TOKEN_KEY = 'lankaTrails.token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true); // true while we validate a stored token
  const [sessionMessage, setSessionMessage] = useState('');

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setAuthToken(null);
    setUser(null);
  }, []);

  const startSession = useCallback((token, newUser) => {
    sessionStorage.setItem(TOKEN_KEY, token);
    setAuthToken(token);
    setUser(newUser);
    setSessionMessage('');
  }, []);

  // On page load: if a token was stored, ask the backend who it belongs to.
  useEffect(() => {
    setUnauthorizedHandler((error) => {
      clearSession();
      setSessionMessage(error.message);
    });

    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      setChecking(false);
      return;
    }
    setAuthToken(token);
    api.me()
      .then((data) => setUser(data.user))
      .catch(() => clearSession())
      .finally(() => setChecking(false));
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const data = await api.login({ email, password });
    startSession(data.token, data.user);
    return data.user;
  }, [startSession]);

  const register = useCallback(async (fullName, email, password) => {
    const data = await api.register({ fullName, email, password });
    startSession(data.token, data.user);
    return data.user;
  }, [startSession]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // even if the call fails, forget the token locally
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(() => ({
    user,
    checking,
    isAdmin: user?.role === 'ADMIN',
    isCustomer: user?.role === 'CUSTOMER',
    sessionMessage,
    login,
    register,
    logout,
  }), [user, checking, sessionMessage, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
