import { useCallback, useEffect, useState } from 'react';
import { api, errMsg, fileUrl } from '../api';
import { useAuth } from '../auth.jsx';
import { useStream } from '../stream';
import { toast } from '../toast';
import MapView from '../components/MapView.jsx';
import LocationPicker from '../components/LocationPicker.jsx';
import { Empty, Field, Modal, PageHead, SeverityBadge } from '../components/UI.jsx';
import { INCIDENT_TYPES, SEVERITIES, TYPE_EMOJI, fmtDate } from '../constants';

const blank = { type: 'Landslide', severity: 'Medium', title: '', description: '', blocksRoad: 'auto', loc: null };

export default function Incidents() {
  const { canManage, user } = useAuth();
  const [tab, setTab] = useState('Active');
  const [type, setType] = useState('All');
  const [severity, setSeverity] = useState('All');
  const [list, setList] = useState([]);
  const [form, setForm] = useState(null);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState(null);

  const load = useCallback(() => api.get('/incidents', { params: { status: tab, type, severity } }).then((r) => setList(r.data)), [tab, type, severity]);
  useEffect(() => {
    load();
  }, [load]);
  useStream({ refresh: (e) => e.scope === 'incidents' && load() });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.loc || !Number.isFinite(form.loc.lat) || !Number.isFinite(form.loc.lng)) return toast('Select the incident location on the map', 'error');
    const fd = new FormData();
    fd.append('type', form.type);
    fd.append('severity', form.severity);
    fd.append('title', form.title);
    fd.append('description', form.description);
    fd.append('lat', form.loc.lat);
    fd.append('lng', form.loc.lng);
    fd.append('locationName', form.loc.name || '');
    if (form.blocksRoad !== 'auto') fd.append('blocksRoad', form.blocksRoad);
    files.forEach((f) => fd.append('photos', f));
    setBusy(true);
    try {
      await api.post('/incidents', fd);
      toast('Incident recorded — routes and dashboard updated');
      setForm(null);
      setFiles([]);
    } catch (x) {
      toast(errMsg(x), 'error');
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (i) => {
    try {
      await api.patch(`/incidents/${i._id}/resolve`);
      toast('Marked as resolved');
    } catch (x) {
      toast(errMsg(x), 'error');
    }
  };
  const remove = async (i) => {
    if (!confirm('Permanently delete this incident record?')) return;
    try {
      await api.delete(`/incidents/${i._id}`);
    } catch (x) {
      toast(errMsg(x), 'error');
    }
  };

  return (
    <>
      <PageHead title="Incident management" sub="Landslides, floods, blockages, heavy rain, damaged bridges and infrastructure problems.">
        <button className="btn primary" onClick={() => setForm({ ...blank })}>
          ＋ Report incident
        </button>
      </PageHead>

      <div className="card flush">
        <MapView height={340} incidents={list.filter((i) => i.status === 'Active')} fit={[[24.0, 89.5], [28.2, 96.0]]} />
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="tabs">
            {['Active', 'Resolved', 'All'].map((t) => (
              <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </div>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option>All</option>
            {INCIDENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option>All</option>
            {SEVERITIES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        {list.length === 0 && <Empty>No incidents.</Empty>}
        <div className="inc-list">
          {list.map((i) => (
            <div key={i._id} className={`inc-card ${i.status === 'Resolved' ? 'done' : ''}`}>
              <div className="inc-main">
                <div className="inc-title">
                  <span className="big">{TYPE_EMOJI[i.type]}</span>
                  <div>
                    <b>{i.title}</b>
                    <div className="muted">
                      {i.location.name} · {i.location.district}, {i.location.state}
                    </div>
                  </div>
                </div>
                <p>{i.description || <span className="muted">No description.</span>}</p>
                <div className="chips">
                  <SeverityBadge severity={i.severity} />
                  {i.blocksRoad && <span className="badge st-delayed">🚫 Blocks road</span>}
                  <span className="badge st-avail">{i.status}</span>
                  <span className="badge st-avail">{i.source}</span>
                </div>
                <small className="muted">
                  Reported {fmtDate(i.createdAt)} by {i.reportedBy}
                  {i.resolvedAt ? ` · resolved ${fmtDate(i.resolvedAt)}` : ''}
                </small>
              </div>
              <div className="inc-side">
                {i.photos?.map((p) => (
                  <img key={p} src={fileUrl(p)} alt="incident" onClick={() => setPhoto(fileUrl(p))} />
                ))}
                {canManage && i.status === 'Active' && (
                  <button className="btn sm primary" onClick={() => resolve(i)}>
                    ✔ Mark resolved
                  </button>
                )}
                {user.role === 'admin' && (
                  <button className="btn sm danger" onClick={() => remove(i)}>
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {form && (
        <Modal title="Report incident" onClose={() => setForm(null)} wide>
          <form onSubmit={submit} className="form-grid">
            <Field label="Incident type">
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {INCIDENT_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Severity">
              <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                {SEVERITIES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Title (optional)">
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. NH6 blocked near Umiam" />
            </Field>
            <Field label="Blocks the road?">
              <select value={form.blocksRoad} onChange={(e) => setForm({ ...form, blocksRoad: e.target.value })}>
                <option value="auto">Auto (by type &amp; severity)</option>
                <option value="true">Yes — road blocked</option>
                <option value="false">No — passable</option>
              </select>
            </Field>
            <div className="span-2">
              <Field label="Description">
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
            </div>
            <div className="span-2">
              <Field label="Photographs (up to 4)">
                <input type="file" accept="image/*" multiple onChange={(e) => setFiles([...e.target.files].slice(0, 4))} />
              </Field>
              <div className="thumbs">
                {files.map((f) => (
                  <img key={f.name + f.size} src={URL.createObjectURL(f)} alt="preview" />
                ))}
              </div>
            </div>
            <div className="span-2">
              <span className="label">Location</span>
              <LocationPicker value={form.loc} onChange={(loc) => setForm({ ...form, loc })} />
            </div>
            <div className="form-actions span-2">
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? 'Saving…' : 'Submit incident'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {photo && (
        <Modal title="Photo" onClose={() => setPhoto(null)} wide>
          <img src={photo} alt="incident" style={{ width: '100%' }} />
        </Modal>
      )}
    </>
  );
}