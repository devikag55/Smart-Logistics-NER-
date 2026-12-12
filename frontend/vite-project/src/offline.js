// Offline synchronisation for field reports.
// Reports are stored in IndexedDB (with their photo) while there is no connection and uploaded
// automatically when the browser comes back online. The server de-duplicates by clientId.
import { api } from './api';

const DB = 'ner-offline';
const STORE = 'reports';
const listeners = new Set();

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'clientId' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onerror = () => reject(t.error);
  });
}

export const newClientId = () =>
  window.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const emitChange = async () => {
  const n = (await listQueue()).length;
  listeners.forEach((l) => l(n));
};

export const onQueueChange = (cb) => {
  listeners.add(cb);
  listQueue().then((q) => cb(q.length)).catch(() => {});
  return () => listeners.delete(cb);
};

export async function queueReport(report) {
  await tx('readwrite', (s) => s.put(report));
  await emitChange();
}
export const listQueue = () => tx('readonly', (s) => s.getAll());
const removeQueued = async (id) => {
  await tx('readwrite', (s) => s.delete(id));
  await emitChange();
};

export function toFormData(r) {
  const fd = new FormData();
  ['clientId', 'type', 'severity', 'description', 'locationName', 'lat', 'lng', 'capturedAt', 'submittedOffline'].forEach(
    (k) => r[k] !== undefined && fd.append(k, r[k])
  );
  if (r.photo) fd.append('photo', r.photo, r.photo.name || 'photo.jpg');
  return fd;
}

let flushing = false;
/** Upload every queued report. Returns how many were synced. */
export async function flushQueue() {
  if (flushing || !navigator.onLine || !localStorage.getItem('token')) return 0;
  flushing = true;
  let ok = 0;
  try {
    for (const item of await listQueue()) {
      try {
        await api.post('/reports', toFormData({ ...item, submittedOffline: 'true' }));
        await removeQueued(item.clientId);
        ok++;
      } catch (e) {
        // network down / server error -> stop and retry later.  4xx (bad data) -> drop it so it cannot block the queue.
        if (e.response && e.response.status >= 400 && e.response.status < 500 && e.response.status !== 401) {
          await removeQueued(item.clientId);
        } else break;
      }
    }
  } finally {
    flushing = false;
  }
  return ok;
}