import { useCallback, useEffect, useState } from 'react';
import { api, errMsg, usePlaces } from '../api';
import { useAuth } from '../auth.jsx';
import { useStream } from '../stream';
import { toast } from '../toast';
import { Empty, Field, Modal, PageHead, StatCard } from '../components/UI.jsx';

const CATS = ['Medicine', 'Food', 'Fuel', 'Other'];
const STATUSES = ['Stocked', 'Dispatched', 'Delivered', 'Shortage'];
const PRIOS = ['Normal', 'Essential', 'Emergency'];
const blank = { item: '', category: 'Food', quantity: 0, unit: 'kg', priority: 'Essential', origin: 'Guwahati', destinationDistrict: '', status: 'Stocked' };
const STC = { Stocked: 'st-avail', Dispatched: 'st-transit', Delivered: 'st-sched', Shortage: 'st-delayed' };

export default function Supplies() {
  const { canManage } = useAuth();
  const { places, districts } = usePlaces();
  const [list, setList] = useState([]);
  const [cat, setCat] = useState('All');
  const [status, setStatus] = useState('All');
  const [form, setForm] = useState(null);

  const load = useCallback(() => api.get('/supplies', { params: { category: cat, status } }).then((r) => setList(r.data)), [cat, status]);
  useEffect(() => {
    load();
  }, [load]);
  useStream({ refresh: (e) => e.scope === 'supplies' && load() });

  const save = async (e) => {
    e.preventDefault();
    try {
      const body = { ...form, quantity: Number(form.quantity) };
      if (form._id) await api.put(`/supplies/${form._id}`, body);
      else await api.post('/supplies', body);
      toast('Saved');
      setForm(null);
      load();
    } catch (x) {
      toast(errMsg(x), 'error');
    }
  };
  const del = async (s) => {
    if (!confirm(`Delete ${s.item}?`)) return;
    await api.delete(`/supplies/${s._id}`);
    load();
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const count = (s) => list.filter((x) => x.status === s).length;

  return (
    <>
      <PageHead title="Supply management" sub="Essential goods, their priority and delivery status.">
        {canManage && (
          <button className="btn primary" onClick={() => setForm({ ...blank })}>
            ＋ Add supply
          </button>
        )}
      </PageHead>
      <div className="stats four">
        <StatCard label="Stocked" value={count('Stocked')} tone="good" />
        <StatCard label="Dispatched" value={count('Dispatched')} tone="info" />
        <StatCard label="Delivered" value={count('Delivered')} />
        <StatCard label="Shortage" value={count('Shortage')} tone={count('Shortage') ? 'bad' : 'good'} />
      </div>
      <div className="card">
        <div className="toolbar">
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option>All</option>
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>All</option>
            {STATUSES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Priority</th>
                <th>Origin → District</th>
                <th>Status</th>
                <th>Vehicle</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s._id}>
                  <td>
                    <b>{s.item}</b>
                  </td>
                  <td>{s.category}</td>
                  <td>
                    {s.quantity.toLocaleString()} {s.unit}
                  </td>
                  <td>
                    <span className={`badge ${s.priority === 'Emergency' ? 'st-delayed' : s.priority === 'Essential' ? 'st-sched' : 'st-avail'}`}>{s.priority}</span>
                  </td>
                  <td>
                    {s.origin} → {s.destinationDistrict || '—'}
                  </td>
                  <td>
                    <span className={`badge ${STC[s.status]}`}>{s.status}</span>
                  </td>
                  <td>{s.vehicleNumber || '—'}</td>
                  <td className="actions">
                    {canManage && (
                      <>
                        <button className="btn sm ghost" onClick={() => setForm({ ...s })}>
                          Edit
                        </button>
                        <button className="btn sm danger" onClick={() => del(s)}>
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <Empty>No supplies.</Empty>}
        </div>
      </div>
      {form && (
        <Modal title={form._id ? 'Edit supply' : 'Add supply'} onClose={() => setForm(null)}>
          <form className="form-grid" onSubmit={save}>
            <Field label="Item">
              <input value={form.item} onChange={set('item')} required />
            </Field>
            <Field label="Category">
              <select value={form.category} onChange={set('category')}>
                {CATS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Quantity">
              <input type="number" min="0" value={form.quantity} onChange={set('quantity')} />
            </Field>
            <Field label="Unit">
              <input value={form.unit} onChange={set('unit')} />
            </Field>
            <Field label="Priority">
              <select value={form.priority} onChange={set('priority')}>
                {PRIOS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select value={form.status} onChange={set('status')}>
                {STATUSES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Origin">
              <select value={form.origin} onChange={set('origin')}>
                {places.map((p) => (
                  <option key={p.name}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Destination district">
              <select value={form.destinationDistrict} onChange={set('destinationDistrict')}>
                <option value="">—</option>
                {districts.map((p) => (
                  <option key={p.name}>{p.name}</option>
                ))}
              </select>
            </Field>
            <div className="form-actions span-2">
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn primary">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}