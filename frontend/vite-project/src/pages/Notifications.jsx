import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { useStream } from '../stream';
import { Empty, PageHead } from '../components/UI.jsx';
import { LANGS, timeAgo, tr } from '../constants';

const ICON = { incident: '⚠️', weather: '⛈️', route: '🧭', delivery: '📦', system: 'ℹ️' };

export default function Notifications() {
  const { user, setLanguage } = useAuth();
  const [data, setData] = useState({ items: [], unread: 0 });

  const load = useCallback(() => api.get('/notifications').then((r) => setData(r.data)), []);
  useEffect(() => {
    load();
  }, [load]);
  useStream({ refresh: (e) => e.scope === 'notifications' && load() });

  const read = async (n) => {
    if (n.read) return;
    await api.patch(`/notifications/${n._id}/read`);
    load();
  };
  const readAll = async () => {
    await api.patch('/notifications/read-all');
    load();
  };

  return (
    <>
      <PageHead title="Notification centre" sub="Logistics alerts in your preferred language.">
        <select value={user.language} onChange={(e) => setLanguage(e.target.value)}>
          {LANGS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
        <button className="btn ghost" onClick={readAll} disabled={!data.unread}>
          Mark all read ({data.unread})
        </button>
      </PageHead>
      <div className="card">
        {data.items.length === 0 && <Empty>No notifications.</Empty>}
        {data.items.map((n) => (
          <div key={n._id} className={`notif sev-${n.severity} ${n.read ? 'read' : ''}`} onClick={() => read(n)}>
            <span className="notif-ico">{ICON[n.kind] || 'ℹ️'}</span>
            <div>
              <b>{tr(n.title, user.language)}</b>
              <p>{tr(n.message, user.language)}</p>
              <small>{timeAgo(n.createdAt)}</small>
            </div>
            {!n.read && <i className="unread-dot" />}
          </div>
        ))}
      </div>
    </>
  );
}