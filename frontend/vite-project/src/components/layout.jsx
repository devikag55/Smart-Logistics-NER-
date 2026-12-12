import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { api } from '../api';
import { useStream } from '../stream';
import { flushQueue, onQueueChange } from '../offline';
import { LANGS } from '../constants';
import { Toaster } from './UI.jsx';
import { toast } from '../toast';

const NAV = [
  ['/', '📊', 'Dashboard'],
  ['/vehicles', '🚚', 'Vehicles'],
  ['/map', '🗺️', 'Live GIS Map'],
  ['/routes', '🧭', 'Route Planning'],
  ['/emergency', '🚑', 'Emergency Mode'],
  ['/incidents', '⚠️', 'Incidents'],
  ['/weather', '⛈️', 'Weather'],
  ['/reports', '📝', 'Field Reports'],
  ['/districts', '📍', 'District Access'],
  ['/predictions', '🧠', 'AI Risk Prediction'],
  ['/supplies', '📦', 'Supplies'],
  ['/analytics', '📈', 'Analytics'],
  ['/notifications', '🔔', 'Notifications'],
];

export default function Layout() {
  const { user, logout, setLanguage } = useAuth();
  const nav = useNavigate();
  const [unread, setUnread] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(0);
  const [open, setOpen] = useState(false);

  const loadUnread = () => api.get('/notifications').then((r) => setUnread(r.data.unread)).catch(() => {});

  useEffect(() => {
    loadUnread();
    const up = async () => {
      setOnline(true);
      const n = await flushQueue();
      if (n) toast(`${n} offline field report${n > 1 ? 's' : ''} synced`);
    };
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    const off = onQueueChange(setPending);
    flushQueue().then((n) => n && toast(`${n} offline field report${n > 1 ? 's' : ''} synced`));
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
      off();
    };
  }, []);

  useStream({
    notification: (n) => {
      loadUnread();
      toast(`🔔 ${n.title?.[user.language] || n.title?.en}`, n.severity === 'critical' ? 'error' : 'ok');
    },
    refresh: (e) => e.scope === 'notifications' && loadUnread(),
  });

  return (
    <div className="shell">
      <aside className={`side ${open ? 'open' : ''}`}>
        <div className="brand">
          <span className="logo">🏔️</span>
          <div>
            <b>NER Logistics</b>
            <small>Intelligence Platform</small>
          </div>
        </div>
        <nav onClick={() => setOpen(false)}>
          {NAV.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span>{icon}</span>
              {label}
              {to === '/notifications' && unread > 0 && <em>{unread}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">SIH26002 · Smart Logistics &amp; Accessibility</div>
      </aside>

      <div className="main">
        <header className="top">
          <button className="icon-btn burger" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            ☰
          </button>
          <div className="top-right">
            <span className={`pill ${online ? 'on' : 'off'}`}>{online ? '● Online' : '○ Offline'}</span>
            {pending > 0 && (
              <button className="pill warn" onClick={() => flushQueue().then((n) => toast(n ? `${n} synced` : 'Still offline', n ? 'ok' : 'error'))}>
                ⏳ {pending} report{pending > 1 ? 's' : ''} waiting to sync
              </button>
            )}
            <select className="lang" value={user.language} onChange={(e) => setLanguage(e.target.value)} title="Alert language">
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  🌐 {l.label}
                </option>
              ))}
            </select>
            <button className="icon-btn bell" onClick={() => nav('/notifications')} aria-label="Notifications">
              🔔{unread > 0 && <i>{unread}</i>}
            </button>
            <div className="who">
              <b>{user.name}</b>
              <small>{user.role}</small>
            </div>
            <button className="btn ghost" onClick={logout}>
              Log out
            </button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      <Toaster />
    </div>
  );
}