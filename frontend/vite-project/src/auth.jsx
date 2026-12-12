import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { closeStream } from './stream';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const finish = (data) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
  };
  const login = async (email, password) => finish((await api.post('/auth/login', { email, password })).data);
  const register = async (name, email, password) => finish((await api.post('/auth/register', { name, email, password })).data);
  const logout = () => {
    closeStream();
    localStorage.removeItem('token');
    setUser(null);
  };
  const setLanguage = async (language) => setUser((await api.patch('/auth/language', { language })).data.user);

  const canManage = user && ['admin', 'dispatcher'].includes(user.role);
  return <Ctx.Provider value={{ user, loading, login, register, logout, setLanguage, canManage }}>{children}</Ctx.Provider>;
}