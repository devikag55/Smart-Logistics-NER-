import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useStream } from '../stream';
import MapView from '../components/MapView.jsx';
import { PageHead, StatCard } from '../components/UI.jsx';
import { ACCESS_COLOR } from '../constants';

export default function Districts() {
  const [d, setD] = useState(null);
  const [state, setState] = useState('All');
  const [status, setStatus] = useState('All');

  const load = useCallback(() => api.get('/districts').then((r) => setD(r.data)), []);
  useEffect(() => {
    load();
  }, [load]);
  useStream({ refresh: (e) => ['incidents', 'districts'].includes(e.scope) && load() });

  if (!d) return <div className="splash">Assessing district accessibility…</div>;
  const all = d.districts;
  const states = ['All', ...new Set(all.map((x) => x.state))];
  const shown = all.filter((x) => (state === 'All' || x.state === state) && (status === 'All' || x.status === status));
  const n = (s) => all.filter((x) => x.status === s).length;

  return (
    <>
      <PageHead title="District accessibility" sub="Which districts can be reached right now — based on active incidents, blocked roads and forecast rainfall." />
      {!d.weatherAvailable && <div className="alert warn">Weather unavailable — status is based on incidents only.</div>}
      <div className="stats three">
        <StatCard label="Accessible" value={n('Accessible')} tone="good" icon="🟢" />
        <StatCard label="Partially accessible" value={n('Partially Accessible')} tone="warn" icon="🟠" />
        <StatCard label="Disrupted" value={n('Disrupted')} tone="bad" icon="🔴" />
      </div>
      <div className="card flush">
        <MapView height={400} districts={shown} fit={[[22.5, 88.0], [28.4, 96.0]]} showRadius={false} />
      </div>
      <div className="card">
        <div className="toolbar">
          <select value={state} onChange={(e) => setState(e.target.value)}>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {['All', 'Accessible', 'Partially Accessible', 'Disrupted'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="dist-grid">
          {shown.map((x) => (
            <div key={x.name} className="dist" style={{ borderLeftColor: ACCESS_COLOR[x.status] }}>
              <b>{x.name}</b>
              <small>{x.state}</small>
              <span style={{ color: ACCESS_COLOR[x.status] }}>● {x.status}</span>
              <small className="muted">{x.reasons.length ? x.reasons.join(' · ') : 'No active disruption'}</small>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}