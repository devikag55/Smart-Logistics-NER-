import axios from 'axios';
import { useEffect, useState } from 'react';

const BASE = import.meta.env.VITE_API_URL || '/api';
export const API_BASE = BASE;
const ORIGIN = BASE.startsWith('http') ? new URL(BASE).origin : '';

export const api = axios.create({ baseURL: BASE });

api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e.response?.status === 401 && !location.pathname.startsWith('/login')) {
      localStorage.removeItem('token');
      location.href = '/login';
    }
    return Promise.reject(e);
  }
);

export const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
export const fileUrl = (p) => (p ? ORIGIN + p : '');

// ---- places (cached for the whole session)
let placesCache = null;
export function usePlaces() {
  const [data, setData] = useState(placesCache || { places: [], districts: [] });
  useEffect(() => {
    if (placesCache) return;
    api.get('/places').then((r) => {
      placesCache = r.data;
      setData(r.data);
    });
  }, []);
  return data;
}