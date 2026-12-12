import { useCallback, useEffect, useState } from 'react';
import { api, errMsg, fileUrl } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useStream } from '../stream.js';
import { toast } from '../toast.js';
import { flushQueue, listQueue, newClientId, onQueueChange, queueReport, toFormData } from '../offline.js';
import LocationPicker from '../components/LocationPicker.jsx';
import { Empty, Field, PageHead, SeverityBadge } from '../components/UI.jsx';
import { INCIDENT_TYPES, SEVERITIES, TYPE_EMOJI, fmtDate } from '../constants.js';

const blank = { type: 'Landslide', severity: 'Medium', description: '', loc: null };

export default function FieldReports() {
  const { canManage } = useAuth();
  const [f, setF] = useState(blank);
  const [photo, setPhoto] = useState(null);
  const [list, setList] = useState([]);
  const [queued, setQueued] = useState([]);
  const [filter, setFilter] = useState('All');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get('/reports', { params: { status: filter } }).then((r) => setList(r.data)).catch(() => {}), [filter]);
  const loadQueue = useCallback(() => listQueue().then(setQueued).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    loadQueue();
    return onQueueChange(loadQueue);
  }, [loadQueue]);
  useStream({ refresh: (e) => e.scope === 'reports' && load() });

  const submit = async (e) => {
    e.preventDefault();
    if (!f.loc || !Number.isFinite(f.loc.lat) || !Number.isFinite(f.loc.lng)) return toast('Choose the location first', 'error');
    const report = {
      clientId: newClientId(),
      type: f.type,
      severity: f.severity,
      description: f.description,
      locationName: f.loc.name || '',
      lat: f.loc.lat,
      lng: f.loc.lng,
      capturedAt: new Date().toISOString(),
      photo: photo || undefined,
    };
    setBusy(true);
    try {
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { offline: true });
      await api.post('/reports', toFormData(report));
      toast('Report submitted — an administrator will verify it');
      load();
    } catch (x) {
      if (x.offline || !x.response) {
        await queueReport(report); // keeps the photo Blob in IndexedDB
        toast('📴 No connection — saved on this device and will sync automatically', 'ok');
      } else {
        setBusy(false);
        return toast(errMsg(x), 'error');
      }
    }
    setBusy(false);
    setF(blank);
    setPhoto(null);
    e.target.reset();
  };

  const verify = async (r) => {
    const severity = prompt('Confirm severity (Low / Medium / High / Critical):', r.severity);
    if (!severity) return;
    if (!SEVERITIES.includes(severity)) return toast('Severity must be Low, Medium, High or Critical', 'error');
    try {
      await api.patch(`/reports/${r._id}/verify`, { severity });
      toast('Verified — incident created, routes re-assessed');
    } catch (x) {
      toast(errMsg(x), 'error');
    }
  };
  const reject = async (r) => {
    const note = prompt('Reason for rejecting (optional):') ?? null;
    if (note === null) return;
    try {
      await api.patch(`/reports/${r._id}/reject`, { note });
    } catch (x) {
      toast(errMsg(x), 'error');
    }
  };

  return (
    <>
      <PageHead title="Field reports" sub="Ground-level information from drivers and teams. Works offline — reports sync when the network returns." />
      <div className="grid-2">
        <form className="card" onSubmit={submit}>
          <h3>Submit a report</h3>
          <div className="form-grid">
            <Field label="Incident type">
              <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
                {INCIDENT_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="How severe does it look?">
              <select value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}>
                {SEVERITIES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <div className="span-2">
              <Field label="Description">
                <textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Large landslide, one lane open, trucks queueing" />
              </Field>
            </div>
            <div className="span-2">
              <Field label="Photograph">
                <input type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files[0] || null)} />
              </Field>
            </div>
            <div className="span-2">
              <span className="label">Location</span>
              <LocationPicker value={f.loc} onChange={(loc) => setF({ ...f, loc })} height={230} />
            </div>
          </div>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Submitting…' : 'Submit report'}
          </button>
        </form>

        <div className="stack">
          {queued.length > 0 && (
            <div className="card offline-card">
              <div className="card-head">
                <h3>📴 Waiting to sync ({queued.length})</h3>
                <button className="btn sm primary" onClick={() => flushQueue().then((n) => toast(n ? `${n} synced` : 'Still offline', n ? 'ok' : 'error'))}>
                  Sync now
                </button>
              </div>
              {queued.map((q) => (
                <div key={q.clientId} className="inc-row">
                  <div>
                    <b>
                      {TYPE_EMOJI[q.type]} {q.type}
                    </b>
                    <div className="muted">
                      {q.locationName || `${(+q.lat).toFixed(3)}, ${(+q.lng).toFixed(3)}`} · saved {fmtDate(q.capturedAt)}
                      {q.photo ? ' · 📷' : ''}
                    </div>
                  </div>
                  <span className="badge st-sched">Stored locally</span>
                </div>
              ))}
            </div>
          )}

          <div className="card">
            <div className="card-head">
              <h3>{canManage ? 'Reports to review' : 'My reports'}</h3>
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                {['All', 'Pending', 'Verified', 'Rejected'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            {list.length === 0 && <Empty>No reports.</Empty>}
            {list.map((r) => (
              <div key={r._id} className="report">
                <div className="report-main">
                  <b>
                    {TYPE_EMOJI[r.type]} {r.type}
                  </b>{' '}
                  <SeverityBadge severity={r.severity} /> <span className={`badge rs-${r.status}`}>{r.status}</span>
                  {r.submittedOffline && <span className="badge st-sched">sent offline</span>}
                  <div className="muted">
                    {r.location.name || `${r.location.lat.toFixed(3)}, ${r.location.lng.toFixed(3)}`} · by {r.reporterName} · {fmtDate(r.capturedAt || r.createdAt)}
                  </div>
                  {r.description && <p>{r.description}</p>}
                  {r.reviewNote && <small className="muted">Note: {r.reviewNote}</small>}
                  {canManage && r.status === 'Pending' && (
                    <div className="row">
                      <button className="btn sm primary" onClick={() => verify(r)}>
                        ✔ Verify → incident
                      </button>
                      <button className="btn sm danger" onClick={() => reject(r)}>
                        Reject
                      </button>
                    </div>
                  )}
                </div>
                {r.photo && <img src={fileUrl(r.photo)} alt="report" />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}