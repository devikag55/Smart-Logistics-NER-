import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { useStream } from '../stream';
import MapView from '../components/MapView.jsx';
import { PageHead, StatCard, SeverityBadge } from '../components/UI.jsx';
import { timeAgo, tr } from '../constants';

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);

  const load = useCallback(() => api.get('/dashboard').then((r) => setD(r.data)), []);
  useEffect(() => {
    load();
  }, [load]);

  useStream({
    stats: (stats) => setD((x) => x && { ...x, stats }),
    positions: (ps) =>
      setD((x) => {
        if (!x) return x;
        const m = new Map(ps.map((p) => [p.id, p]));
        return {
          ...x,
          vehicles: x.vehicles.map((v) => {
            const p = m.get(v._id);
            return p
              ? { ...v, status: p.status, progress: p.progress, etaMin: p.etaMin, currentLocation: { name: p.locationName, lat: p.lat, lng: p.lng } }
              : v;
          }),
        };
      }),
    refresh: (e) => ['vehicles', 'incidents', 'notifications', 'activity'].includes(e.scope) && load(),
  });

  if (!d) return <div className="splash">Loading dashboard…</div>;
  const s = d.stats;
  const inTransit = d.vehicles.filter((v) => v.destination && v.status !== 'Available');

  return (
    <>
      <PageHead title="Operations dashboard" sub="Live overview of logistics across the North Eastern Region — updates automatically." />
      <div className="stats">
        <StatCard icon="🚚" label="Total vehicles" value={s.totalVehicles} />
        <StatCard icon="🟢" label="Active vehicles" value={s.activeVehicles} hint="In transit + delayed" tone="good" />
        <StatCard icon="🛣️" label="In transit" value={s.inTransit} tone="info" />
        <StatCard icon="🗓️" label="Scheduled deliveries" value={s.scheduledDeliveries} />
        <StatCard icon="🚧" label="Blocked roads" value={s.blockedRoads} tone={s.blockedRoads ? 'bad' : 'good'} />
        <StatCard icon="🚨" label="Critical incidents" value={s.criticalIncidents} tone={s.criticalIncidents ? 'bad' : 'good'} />
        <StatCard
          icon="🛡️"
          label="Safe route %"
          value={`${s.safeRoutePercent}%`}
          hint="Active routes with risk < 50"
          tone={s.safeRoutePercent >= 80 ? 'good' : s.safeRoutePercent >= 50 ? 'warn' : 'bad'}
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h3>Live map</h3>
            <Link to="/map">Open full map →</Link>
          </div>
          <MapView vehicles={d.vehicles} incidents={d.incidents} height={430} fit={[[24.0, 89.5], [28.2, 96.0]]} />
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h3>Recent alerts</h3>
              <Link to="/notifications">All →</Link>
            </div>
            {d.alerts.length === 0 && <p className="muted">No alerts yet.</p>}
            {d.alerts.map((a) => (
              <div key={a._id} className={`alert-row sev-${a.severity}`}>
                <b>{tr(a.title, user.language)}</b>
                <span>{tr(a.message, user.language)}</span>
                <small>{timeAgo(a.createdAt)}</small>
              </div>
            ))}
          </div>
          <div className="card">
            <div className="card-head">
              <h3>Recent activity</h3>
            </div>
            <ul className="feed">
              {d.activity.map((a) => (
                <li key={a._id}>
                  <span>{a.message}</span>
                  <small>{timeAgo(a.createdAt)}</small>
                </li>
              ))}
              {d.activity.length === 0 && <li className="muted">Nothing yet.</li>}
            </ul>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h3>Deliveries in progress</h3>
          </div>
          {inTransit.length === 0 && <p className="muted">No vehicles on the road.</p>}
          {inTransit.map((v) => (
            <div key={v._id} className="trip">
              <div>
                <b>{v.vehicleNumber}</b> <small>{v.driverName}</small>
                <div className="muted">
                  {v.currentLocation.name} → {v.destination.name}
                </div>
              </div>
              <div className="trip-bar">
                <div className="progress">
                  <div style={{ width: `${v.progress}%` }} />
                </div>
                <small>
                  {v.progress}% · ETA {v.etaMin} min · {v.status}
                </small>
              </div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-head">
            <h3>Active incidents</h3>
            <Link to="/incidents">Manage →</Link>
          </div>
          {d.incidents.length === 0 && <p className="muted">No active incidents.</p>}
          {d.incidents.slice(0, 8).map((i) => (
            <div key={i._id} className="inc-row">
              <div>
                <b>{i.title}</b>
                <div className="muted">
                  {i.location.name}
                  {i.blocksRoad ? ' · 🚫 blocks road' : ''}
                </div>
              </div>
              <SeverityBadge severity={i.severity} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}