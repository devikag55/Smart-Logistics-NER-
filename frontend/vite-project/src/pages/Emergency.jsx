import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errMsg, usePlaces } from '../api';
import { useAuth } from '../auth.jsx';
import { toast } from '../toast';
import MapView from '../components/MapView.jsx';
import { PageHead, RiskBadge } from '../components/UI.jsx';
import { fmtMin } from '../constants';

export default function Emergency() {
  const { canManage } = useAuth();
  const { places } = usePlaces();
  const nav = useNavigate();
  const [dest, setDest] = useState('Tawang');
  const [cargoType, setCargoType] = useState('Medicine');
  const [res, setRes] = useState(null);
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState(false);

  const find = async () => {
    setBusy(true);
    setRes(null);
    try {
      const r = await api.post('/routes/emergency', { destination: dest, cargoType, dispatch: false });
      setRes(r.data);
      setPick(0);
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const dispatch = async () => {
    const c = res.candidates[pick];
    if (!confirm(`Dispatch ${c.vehicle.vehicleNumber} to ${dest} with ${cargoType}?`)) return;
    try {
      await api.post('/routes/emergency', { destination: dest, cargoType, dispatch: true, vehicleId: c.vehicle.id });
      toast('Emergency dispatch started');
      nav('/map');
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };

  const c = res?.candidates[pick];

  return (
    <>
      <PageHead title="🚑 Emergency mode" sub="Finds the nearest available vehicle and the fastest route that is still safe — for emergency medicine and food delivery." />
      <div className="card emergency">
        <div className="plan-form">
          <label className="field">
            <span>Destination (affected area)</span>
            <input list="elist" value={dest} onChange={(e) => setDest(e.target.value)} />
            <datalist id="elist">
              {places.map((p) => (
                <option key={p.name} value={p.name} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Cargo type</span>
            <select value={cargoType} onChange={(e) => setCargoType(e.target.value)}>
              <option>Medicine</option>
              <option>Food</option>
            </select>
          </label>
          <button className="btn danger" onClick={find} disabled={busy}>
            {busy ? 'Searching…' : '🔎 Find fastest safe option'}
          </button>
        </div>
      </div>

      {res && (
        <div className="grid-2 plan-grid">
          <div className="stack">
            {res.candidates.map((x, i) => (
              <div key={x.vehicle.id} className={`route-card ${i === pick ? 'on' : ''} ${x.route.blocked ? 'blocked' : ''}`} onClick={() => setPick(i)}>
                <div className="route-top">
                  <b>
                    {x.vehicle.vehicleNumber} · {x.vehicle.type}
                  </b>
                  {i === 0 && !x.route.blocked && <span className="tag good">★ Best option</span>}
                  {x.route.blocked && <span className="tag bad">🚫 Blocked</span>}
                </div>
                <div className="muted">
                  {x.vehicle.driverName} · at {x.vehicle.location.name} · {x.straightLineKm} km away (straight line) · {x.vehicle.loadCapacity} t
                </div>
                <div className="route-metrics">
                  <div>
                    <small>ETA</small>
                    <b>{fmtMin(x.route.adjustedDurationMin)}</b>
                  </div>
                  <div>
                    <small>Road distance</small>
                    <b>{x.route.distanceKm} km</b>
                  </div>
                  <div>
                    <small>Risk</small>
                    <RiskBadge level={x.route.riskLevel} score={x.route.riskScore} />
                  </div>
                  <div>
                    <small>Alternatives</small>
                    <b>{x.alternatives}</b>
                  </div>
                </div>
              </div>
            ))}
            <div className="card">
              <h3>Stock on hand ({cargoType})</h3>
              {res.stock.length === 0 ? (
                <p className="muted">No stocked {cargoType.toLowerCase()} recorded — add stock under Supplies.</p>
              ) : (
                res.stock.map((s) => (
                  <p key={s._id}>
                    <b>{s.quantity.toLocaleString()}</b> {s._id} across {s.items} item(s)
                  </p>
                ))
              )}
              {canManage && (
                <button className="btn danger" disabled={c?.route.blocked} onClick={dispatch}>
                  🚨 Dispatch {c?.vehicle.vehicleNumber} now
                </button>
              )}
            </div>
          </div>
          <div className="card flush sticky">
            <MapView
              height={540}
              routes={c ? [{ key: 'e', coords: c.route.coords, color: c.route.blocked ? '#c92a2a' : '#e03131', weight: 7 }] : []}
              fit={c ? c.route.coords.filter((_, i) => i % 8 === 0) : undefined}
              pins={c ? [
                { lat: c.vehicle.location.lat, lng: c.vehicle.location.lng, emoji: '🚚', label: c.vehicle.vehicleNumber },
                { lat: res.destination.lat, lng: res.destination.lng, emoji: '🏥', label: res.destination.name },
              ] : []}
            />
          </div>
        </div>
      )}
    </>
  );
}