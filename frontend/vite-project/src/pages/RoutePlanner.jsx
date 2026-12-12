import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api, errMsg, usePlaces } from '../api';
import { useAuth } from '../auth.jsx';
import { toast } from '../toast';
import MapView from '../components/MapView.jsx';
import { PageHead, Progress, RiskBadge } from '../components/UI.jsx';
import { RISK_COLOR, fmtMin } from '../constants';

export default function RoutePlanner() {
  const { canManage } = useAuth();
  const { places } = usePlaces();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [from, setFrom] = useState(params.get('from') || 'Guwahati');
  const [to, setTo] = useState(params.get('to') || 'Shillong');
  const [vehicleId, setVehicleId] = useState(params.get('vehicle') || '');
  const [vehicles, setVehicles] = useState([]);
  const [plan, setPlan] = useState(null);
  const [selId, setSelId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cargo, setCargo] = useState('');
  const [startNow, setStartNow] = useState(true);
  const [incidents, setIncidents] = useState([]);

  useEffect(() => {
    api.get('/vehicles').then((r) => setVehicles(r.data.filter((v) => v.status !== 'Maintenance')));
    api.get('/incidents', { params: { status: 'Active' } }).then((r) => setIncidents(r.data));
  }, []);

  const run = async (f = from, t = to) => {
    setLoading(true);
    setPlan(null);
    try {
      const r = await api.get('/routes/plan', { params: { from: f, to: t } });
      setPlan(r.data);
      setSelId(r.data.recommendedId);
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params.get('from') && params.get('to')) run(params.get('from'), params.get('to'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickVehicle = (id) => {
    setVehicleId(id);
    const v = vehicles.find((x) => x._id === id);
    if (v) {
      setFrom(v.status === 'Available' ? v.currentLocation.name : `${v.currentLocation.lat.toFixed(4)},${v.currentLocation.lng.toFixed(4)}`);
      if (v.destination && !params.get('to')) setTo(v.destination.name);
    }
  };

  const sel = plan?.routes.find((r) => r.id === selId);
  const rec = plan?.routes.find((r) => r.id === plan.recommendedId);
  const shortest = plan?.routes.find((r) => r.id === plan.shortestId);

  const dispatch = async () => {
    try {
      const r = await api.post('/routes/dispatch', {
        vehicleId,
        route: sel,
        source: plan.source,
        destination: plan.destination,
        start: startNow,
        cargo,
      });
      toast(r.data.rerouted ? 'Vehicle re-routed' : 'Vehicle dispatched');
      nav('/map');
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };

  const mapRoutes = (plan?.routes || []).map((r) => ({
    key: r.id,
    coords: r.coords,
    color: r.blocked ? '#c92a2a' : r.id === selId ? RISK_COLOR[r.riskLevel] : '#868e96',
    weight: r.id === selId ? 7 : 4,
    opacity: r.id === selId ? 0.95 : 0.55,
    dashArray: r.blocked ? '8 8' : undefined,
  }));
  // draw selected route last (on top)
  mapRoutes.sort((a, b) => (a.key === selId) - (b.key === selId));

  return (
    <>
      <PageHead title="AI route planning" sub="Compares routes on time, weather, terrain and live incidents — and recommends the safest feasible one, not just the shortest." />
      <div className="card">
        <div className="plan-form">
          <label className="field">
            <span>Vehicle (optional)</span>
            <select value={vehicleId} onChange={(e) => pickVehicle(e.target.value)}>
              <option value="">— none —</option>
              {vehicles.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.vehicleNumber} · {v.status} · {v.currentLocation.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>From</span>
            <input list="plist" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="field">
            <span>To</span>
            <input list="plist" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <datalist id="plist">
            {places.map((p) => (
              <option key={p.name} value={p.name} />
            ))}
          </datalist>
          <button className="btn primary" onClick={() => run()} disabled={loading}>
            {loading ? 'Analysing routes…' : '🧭 Plan routes'}
          </button>
        </div>
        <small className="muted">You can also type coordinates, e.g. 26.14,91.73</small>
      </div>

      {plan && (
        <>
          {plan.provider === 'estimated' && <div className="alert warn">Routing service unreachable — showing a straight-line estimate, not real roads.</div>}
          {plan.noFeasibleRoute && <div className="alert err">Every candidate route is blocked by an active incident. The least risky option is shown; do not dispatch until a road reopens.</div>}
          {rec && shortest && rec.id !== shortest.id && (
            <div className="alert ok">
              ✅ Recommended <b>{rec.name}</b> is safer than the shortest route: risk <b>{rec.riskScore}</b> vs {shortest.riskScore}
              {shortest.blocked ? ' (shortest route is BLOCKED)' : ''}, at {rec.adjustedDurationMin - shortest.adjustedDurationMin >= 0 ? '+' : ''}
              {rec.adjustedDurationMin - shortest.adjustedDurationMin} min.
            </div>
          )}
          <div className="grid-2 plan-grid">
            <div className="stack">
              {plan.routes.map((r) => (
                <div key={r.id} className={`route-card ${r.id === selId ? 'on' : ''} ${r.blocked ? 'blocked' : ''}`} onClick={() => setSelId(r.id)}>
                  <div className="route-top">
                    <b>{r.name}</b>
                    <div>
                      {r.recommended && <span className="tag good">★ Recommended</span>}
                      {r.tags.map((t) => (
                        <span key={t} className="tag">
                          {t}
                        </span>
                      ))}
                      {r.blocked && <span className="tag bad">🚫 Blocked</span>}
                    </div>
                  </div>
                  <div className="route-metrics">
                    <div>
                      <small>Distance</small>
                      <b>{r.distanceKm} km</b>
                    </div>
                    <div>
                      <small>Normal ETA</small>
                      <b>{fmtMin(r.durationMin)}</b>
                    </div>
                    <div>
                      <small>Adjusted ETA</small>
                      <b>{fmtMin(r.adjustedDurationMin)}</b>
                    </div>
                    <div>
                      <small>Risk</small>
                      <RiskBadge level={r.riskLevel} score={r.riskScore} />
                    </div>
                  </div>
                  <Progress value={r.riskScore} color={RISK_COLOR[r.riskLevel]} />
                  <div className="route-notes">
                    {r.weather.available ? (
                      <span>
                        🌧️ Max rain {r.weather.maxRain24h} mm/24h · 💨 {r.weather.maxWind} km/h · slows trip ~{r.weather.slowdownPct}%
                      </span>
                    ) : (
                      <span>🌧️ Weather data unavailable</span>
                    )}
                    {r.blockers.map((b) => (
                      <span key={b.id} className="bad-text">
                        🚫 {b.type} at {b.location.name} ({b.severity})
                      </span>
                    ))}
                    {r.nearby
                      .filter((n) => !n.blocksRoad || !n.onRoute)
                      .map((n) => (
                        <span key={n.id}>
                          ⚠️ {n.type} {n.onRoute ? 'on route' : `${n.distanceKm} km away`} ({n.severity})
                        </span>
                      ))}
                  </div>
                </div>
              ))}

              {canManage && sel && (
                <div className="card">
                  <h3>Dispatch on “{sel.name}”</h3>
                  <div className="form-grid">
                    <label className="field">
                      <span>Vehicle</span>
                      <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                        <option value="">Select a vehicle…</option>
                        {vehicles.map((v) => (
                          <option key={v._id} value={v._id}>
                            {v.vehicleNumber} · {v.status}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>Cargo</span>
                      <input value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="e.g. Rice, 4 t" />
                    </label>
                  </div>
                  <label className="check">
                    <input type="checkbox" checked={startNow} onChange={(e) => setStartNow(e.target.checked)} /> Start immediately (otherwise schedule)
                  </label>
                  <p className="muted">The vehicle begins at the route's origin ({plan.source.name}). If it already has an open delivery, that delivery is re-routed.</p>
                  <button className="btn primary" disabled={!vehicleId || sel.blocked} onClick={dispatch}>
                    {sel.blocked ? 'Route blocked' : '🚚 Dispatch vehicle'}
                  </button>
                </div>
              )}
            </div>
            <div className="card flush sticky">
              <MapView
                height={560}
                routes={mapRoutes}
                incidents={incidents}
                fit={sel ? sel.coords.filter((_, i) => i % 8 === 0) : undefined}
                pins={[
                  { lat: plan.source.lat, lng: plan.source.lng, emoji: '🟢', label: `Start: ${plan.source.name}` },
                  { lat: plan.destination.lat, lng: plan.destination.lng, emoji: '🏁', label: `Destination: ${plan.destination.name}` },
                ]}
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}