import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errMsg } from '../api';
import { useStream } from '../stream';
import { toast } from '../toast';
import MapView from '../components/MapView.jsx';
import { PageHead, Progress, SeverityBadge, StatusBadge } from '../components/UI.jsx';
import { fmtMin, haversineKm } from '../constants';

const NEARBY_KM = 25;

export default function LiveMap() {
  const [vehicles, setVehicles] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [selId, setSelId] = useState(null);
  const [showInc, setShowInc] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [gpsOn, setGpsOn] = useState(false);
  const watchRef = useRef(null);
  const lastSent = useRef(0);

  const load = useCallback(() => {
    api.get('/vehicles').then((r) => setVehicles(r.data));
    api.get('/incidents', { params: { status: 'Active' } }).then((r) => setIncidents(r.data));
  }, []);
  useEffect(load, [load]);

  useStream({
    refresh: (e) => ['vehicles', 'incidents'].includes(e.scope) && load(),
    positions: (ps) => {
      const m = new Map(ps.map((p) => [p.id, p]));
      setVehicles((vs) =>
        vs.map((v) => {
          const p = m.get(v._id);
          return p ? { ...v, status: p.status, progress: p.progress, etaMin: p.etaMin, currentLocation: { name: p.locationName, lat: p.lat, lng: p.lng } } : v;
        })
      );
    },
  });

  const sel = vehicles.find((v) => v._id === selId);
  const nearby = sel
    ? incidents
        .map((i) => ({ ...i, km: haversineKm(sel.currentLocation, i.location) }))
        .filter((i) => i.km <= NEARBY_KM)
        .sort((a, b) => a.km - b.km)
    : [];

  const routes = [];
  if (showRoutes) {
    vehicles.forEach((v) => {
      if (v.route?.coords && v._id !== selId) routes.push({ key: v._id, coords: v.route.coords, color: '#868e96', weight: 3, opacity: 0.5 });
    });
    if (sel?.route?.coords) routes.push({ key: `s-${sel._id}`, coords: sel.route.coords, color: sel.routeBlocked ? '#c92a2a' : '#1971c2', weight: 6 });
  }
  const pins = sel?.destination ? [{ lat: sel.destination.lat, lng: sel.destination.lng, emoji: '🏁', label: `Destination: ${sel.destination.name}` }] : [];

  // ---- stream this device's GPS as the selected vehicle's position (real GPS instead of the simulator)
  const stopGps = useCallback(async () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = null;
    setGpsOn(false);
    if (selId) await api.post(`/vehicles/${selId}/gps-off`).catch(() => {});
  }, [selId]);

  const startGps = () => {
    if (!navigator.geolocation) return toast('GPS not available on this device', 'error');
    watchRef.current = navigator.geolocation.watchPosition(
      (p) => {
        if (Date.now() - lastSent.current < 5000) return;
        lastSent.current = Date.now();
        api.post(`/vehicles/${selId}/location`, { lat: p.coords.latitude, lng: p.coords.longitude }).catch((e) => toast(errMsg(e), 'error'));
      },
      () => toast('Could not read GPS', 'error'),
      { enableHighAccuracy: true }
    );
    setGpsOn(true);
    toast(`Sharing this device's GPS as ${sel.vehicleNumber}`);
  };
  useEffect(() => () => watchRef.current !== null && navigator.geolocation.clearWatch(watchRef.current), []);

  return (
    <>
      <PageHead title="Live GIS tracking" sub="Vehicle positions refresh every few seconds. Click a vehicle to see its route and nearby incidents.">
        <label className="check">
          <input type="checkbox" checked={showInc} onChange={(e) => setShowInc(e.target.checked)} /> Incidents
        </label>
        <label className="check">
          <input type="checkbox" checked={showRoutes} onChange={(e) => setShowRoutes(e.target.checked)} /> Routes
        </label>
      </PageHead>
      <div className="map-layout">
        <div className="card flush">
          <MapView
            height="calc(100vh - 220px)"
            vehicles={vehicles}
            incidents={showInc ? incidents : []}
            routes={routes}
            pins={pins}
            selectedId={selId}
            onVehicleClick={(v) => setSelId(v._id)}
            fit={[[24.0, 89.5], [28.2, 96.0]]}
          />
        </div>
        <div className="side-panel">
          {sel ? (
            <div className="card">
              <div className="card-head">
                <h3>{sel.vehicleNumber}</h3>
                <button className="link" onClick={() => setSelId(null)}>
                  close
                </button>
              </div>
              <p>
                <StatusBadge status={sel.status} /> · {sel.driverName}
              </p>
              <p className="muted">📍 {sel.currentLocation.name}</p>
              {sel.destination ? (
                <>
                  <p>
                    <b>{sel.route ? 'Route' : 'Trip'}:</b> {sel.currentLocation.name} → {sel.destination.name}
                  </p>
                  <Progress value={sel.progress} />
                  <small>
                    {sel.progress}% complete · ETA {fmtMin(sel.etaMin)}
                  </small>
                </>
              ) : (
                <p className="muted">Not on a trip.</p>
              )}
              <h4>Nearby incidents (≤ {NEARBY_KM} km)</h4>
              {nearby.length === 0 && <p className="muted">None nearby.</p>}
              {nearby.map((i) => (
                <div key={i._id} className="inc-row">
                  <div>
                    <b>{i.type}</b>
                    <div className="muted">
                      {i.location.name} · {i.km.toFixed(1)} km
                    </div>
                  </div>
                  <SeverityBadge severity={i.severity} />
                </div>
              ))}
              <div className="gps-box">
                <small>Driver phone as a GPS source:</small>
                {gpsOn ? (
                  <button className="btn sm danger" onClick={stopGps}>
                    ■ Stop sharing GPS
                  </button>
                ) : (
                  <button className="btn sm ghost" onClick={startGps}>
                    📡 Share this device's GPS
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="card">
              <h3>Fleet ({vehicles.length})</h3>
              <div className="legend">
                <span className="dot transit" /> In transit <span className="dot delayed" /> Delayed <span className="dot sched" /> Scheduled{' '}
                <span className="dot avail" /> Available <span className="dot maint" /> Maintenance
              </div>
            </div>
          )}
          <div className="card list-card">
            {vehicles.map((v) => (
              <button key={v._id} className={`veh-row ${v._id === selId ? 'on' : ''}`} onClick={() => setSelId(v._id)}>
                <b>{v.vehicleNumber}</b>
                <StatusBadge status={v.status} />
                <small>{v.destination ? `→ ${v.destination.name} (${v.progress}%)` : v.currentLocation.name}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}