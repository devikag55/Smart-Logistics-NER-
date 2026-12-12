import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errMsg, usePlaces } from '../api';
import { useAuth } from '../auth.jsx';
import { useStream } from '../stream';
import { toast } from '../toast';
import { Empty, Field, Modal, PageHead, Progress, RiskBadge, StatusBadge } from '../components/UI.jsx';
import MapView from '../components/MapView.jsx';
import { VEHICLE_STATUSES, VEHICLE_TYPES, fmtMin } from '../constants';

const NUM_RE = /^[A-Z]{2}\d{2}[A-Z]{0,3}\d{4}$/;
const blank = { vehicleNumber: '', driverName: '', type: 'Truck', loadCapacity: 5, currentLocation: 'Guwahati', status: 'Available', destination: '' };

export default function Vehicles() {
  const { canManage } = useAuth();
  const { places } = usePlaces();
  const [list, setList] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [form, setForm] = useState(null); // null | {…, _id?}
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get('/vehicles', { params: { search, status } }).then((r) => setList(r.data)), [search, status]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  useStream({
    refresh: (e) => e.scope === 'vehicles' && load(),
    positions: (ps) => {
      const m = new Map(ps.map((p) => [p.id, p]));
      const upd = (v) => {
        const p = m.get(v._id);
        return p ? { ...v, progress: p.progress, etaMin: p.etaMin, status: p.status, currentLocation: { name: p.locationName, lat: p.lat, lng: p.lng } } : v;
      };
      setList((l) => l.map(upd));
      setDetail((d) => d && upd(d));
    },
  });

  const needsDest = ['In Transit', 'Scheduled'].includes(form?.status);
  const onTrip = form?._id && ['In Transit', 'Scheduled', 'Delayed'].includes(form.originalStatus);

  const save = async (e) => {
    e.preventDefault();
    const num = form.vehicleNumber.replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (!NUM_RE.test(num)) return toast('Vehicle number must look like KA03AB1234', 'error');
    if (needsDest && !form.destination) return toast('Choose a destination', 'error');
    setBusy(true);
    try {
      const body = { ...form, vehicleNumber: num, loadCapacity: Number(form.loadCapacity) };
      if (!needsDest) delete body.destination;
      if (form._id) await api.put(`/vehicles/${form._id}`, body);
      else await api.post('/vehicles', body);
      toast(form._id ? 'Vehicle updated' : 'Vehicle added');
      setForm(null);
      load();
    } catch (x) {
      toast(errMsg(x), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (v) => {
    if (!confirm(`Delete vehicle ${v.vehicleNumber}? Its open deliveries will be cancelled.`)) return;
    try {
      await api.delete(`/vehicles/${v._id}`);
      toast('Vehicle deleted');
      setDetail(null);
      load();
    } catch (x) {
      toast(errMsg(x), 'error');
    }
  };

  const start = async (v) => {
    try {
      await api.patch(`/vehicles/${v._id}/start`);
      toast(`${v.vehicleNumber} started`);
    } catch (x) {
      toast(errMsg(x), 'error');
    }
  };

  const edit = (v) =>
    setForm({
      _id: v._id,
      vehicleNumber: v.vehicleNumber,
      driverName: v.driverName,
      type: v.type,
      loadCapacity: v.loadCapacity,
      currentLocation: v.currentLocation.name,
      status: v.status,
      originalStatus: v.status,
      destination: v.destination?.name || '',
    });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <PageHead title="Vehicle management" sub="Register, track and manage the fleet.">
        {canManage && (
          <button className="btn primary" onClick={() => setForm({ ...blank })}>
            ＋ Add vehicle
          </button>
        )}
      </PageHead>

      <div className="card">
        <div className="toolbar">
          <input placeholder="🔍 Search by vehicle number (e.g. AS01)" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>All</option>
            {VEHICLE_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <span className="muted">{list.length} vehicle(s)</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Type</th>
                <th>Current location</th>
                <th>Destination</th>
                <th>Status</th>
                <th>Load</th>
                <th>Progress / ETA</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((v) => (
                <tr key={v._id}>
                  <td>
                    <button className="link strong" onClick={() => setDetail(v)}>
                      {v.vehicleNumber}
                    </button>
                  </td>
                  <td>{v.driverName}</td>
                  <td>{v.type}</td>
                  <td>{v.currentLocation.name}</td>
                  <td>{v.destination?.name || '—'}</td>
                  <td>
                    <StatusBadge status={v.status} />
                  </td>
                  <td>{v.loadCapacity} t</td>
                  <td style={{ minWidth: 150 }}>
                    {v.destination ? (
                      <>
                        <Progress value={v.progress} />
                        <small>
                          {v.progress}% · ETA {fmtMin(v.etaMin)}
                        </small>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="actions">
                    {canManage && v.status === 'Scheduled' && (
                      <button className="btn sm primary" onClick={() => start(v)}>
                        Start
                      </button>
                    )}
                    {canManage && v.status === 'Delayed' && (
                      <Link
                        className="btn sm warn"
                        to={`/routes?from=${v.currentLocation.lat.toFixed(4)},${v.currentLocation.lng.toFixed(4)}&to=${encodeURIComponent(v.destination.name)}&vehicle=${v._id}`}
                      >
                        Alternate route
                      </Link>
                    )}
                    {canManage && (
                      <>
                        <button className="btn sm ghost" onClick={() => edit(v)}>
                          Edit
                        </button>
                        <button className="btn sm danger" onClick={() => remove(v)}>
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <Empty>No vehicles match.</Empty>}
        </div>
      </div>

      {form && (
        <Modal title={form._id ? `Edit ${form.vehicleNumber}` : 'Add vehicle'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="form-grid">
            <Field label="Vehicle number" hint="e.g. KA03AB1234">
              <input value={form.vehicleNumber} onChange={set('vehicleNumber')} required />
            </Field>
            <Field label="Driver name">
              <input value={form.driverName} onChange={set('driverName')} required />
            </Field>
            <Field label="Vehicle type">
              <select value={form.type} onChange={set('type')}>
                {VEHICLE_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Load capacity (tonnes)">
              <input type="number" min="0" step="0.1" value={form.loadCapacity} onChange={set('loadCapacity')} />
            </Field>
            <Field label="Current location" hint={onTrip ? 'Tracked automatically while on a trip' : ''}>
              <select value={form.currentLocation} onChange={set('currentLocation')} disabled={onTrip}>
                {onTrip && <option>{form.currentLocation}</option>}
                {places.map((p) => (
                  <option key={p.name}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select value={form.status} onChange={set('status')}>
                {VEHICLE_STATUSES.filter((s) => s !== 'Delayed' || form.originalStatus === 'Delayed').map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            {needsDest && (
              <Field label="Destination" hint="The safest route is planned automatically">
                <select value={form.destination} onChange={set('destination')} required>
                  <option value="">Select…</option>
                  {places.map((p) => (
                    <option key={p.name}>{p.name}</option>
                  ))}
                </select>
              </Field>
            )}
            <div className="form-actions">
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? 'Saving… (planning route)' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal title={`${detail.vehicleNumber} · ${detail.type}`} onClose={() => setDetail(null)} wide>
          <div className="detail-grid">
            <div>
              <p>
                <b>Driver:</b> {detail.driverName}
              </p>
              <p>
                <b>Status:</b> <StatusBadge status={detail.status} />
              </p>
              <p>
                <b>Load capacity:</b> {detail.loadCapacity} tonnes
              </p>
              <p>
                <b>Location:</b> {detail.currentLocation.name}
              </p>
              {detail.destination && (
                <>
                  <p>
                    <b>Destination:</b> {detail.destination.name}
                  </p>
                  <p>
                    <b>Cargo:</b> {detail.cargo || '—'}
                  </p>
                  <p>
                    <b>Delivery progress:</b> {detail.progress}%
                  </p>
                  <Progress value={detail.progress} />
                  <p>
                    <b>ETA:</b> {fmtMin(detail.etaMin)} · <b>Route:</b> {detail.route?.distanceKm} km ·{' '}
                    <RiskBadge level={detail.riskLevel} score={detail.riskScore} />
                  </p>
                  {detail.routeBlocked && <div className="alert err">Route blocked by an incident — find an alternate route.</div>}
                  {detail.route?.estimated && <div className="alert warn">Route is an estimate (routing service was unreachable).</div>}
                </>
              )}
            </div>
            <MapView
              height={300}
              vehicles={[detail]}
              selectedId={detail._id}
              routes={detail.route ? [{ key: 'r', coords: detail.route.coords, color: '#1971c2', weight: 5 }] : []}
              fit={detail.route ? detail.route.coords.filter((_, i) => i % 10 === 0) : [[detail.currentLocation.lat, detail.currentLocation.lng]]}
              pins={detail.destination ? [{ lat: detail.destination.lat, lng: detail.destination.lng, emoji: '🏁', label: detail.destination.name }] : []}
            />
          </div>
        </Modal>
      )}
    </>
  );
}