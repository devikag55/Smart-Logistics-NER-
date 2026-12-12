// Supplies, notifications, places, live stream.
const router = require('express').Router();
const Supply = require('../models/Supply');
const Notification = require('../models/Notification');
const { auth, allow, verify } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { PLACES } = require('../data/places');
const { DISTRICTS } = require('../data/districts');
const { addClient, emit } = require('../utils/events');

// ---- live stream (EventSource cannot set headers, so the JWT comes in the query string)
router.get('/stream', (req, res) => {
  try {
    verify(String(req.query.token || ''));
  } catch {
    return res.status(401).end();
  }
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('event: hello\ndata: {}\n\n');
  addClient(res);
});

router.get('/places', auth, (req, res) => res.json({ places: PLACES, districts: DISTRICTS.map((d) => ({ name: d.name, state: d.state })) }));

// ---- supplies
router.get('/supplies', auth, wrap(async (req, res) => {
  const q = {};
  if (req.query.category && req.query.category !== 'All') q.category = req.query.category;
  if (req.query.status && req.query.status !== 'All') q.status = req.query.status;
  res.json(await Supply.find(q).sort({ priority: 1, createdAt: -1 }));
}));

const supplyFields = (b) => {
  const o = {};
  ['item', 'category', 'quantity', 'unit', 'priority', 'origin', 'destinationDistrict', 'status'].forEach((k) => {
    if (b[k] !== undefined) o[k] = b[k];
  });
  return o;
};

router.post('/supplies', auth, allow('admin', 'dispatcher'), wrap(async (req, res) => {
  if (!req.body.item) throw httpError(400, 'Item name is required');
  const s = await Supply.create(supplyFields(req.body));
  emit('refresh', { scope: 'supplies' });
  res.status(201).json(s);
}));

router.put('/supplies/:id', auth, allow('admin', 'dispatcher'), wrap(async (req, res) => {
  const s = await Supply.findByIdAndUpdate(req.params.id, supplyFields(req.body), { new: true, runValidators: true });
  if (!s) throw httpError(404, 'Supply not found');
  emit('refresh', { scope: 'supplies' });
  res.json(s);
}));

router.delete('/supplies/:id', auth, allow('admin', 'dispatcher'), wrap(async (req, res) => {
  await Supply.findByIdAndDelete(req.params.id);
  emit('refresh', { scope: 'supplies' });
  res.json({ ok: true });
}));

// ---- notification centre
router.get('/notifications', auth, wrap(async (req, res) => {
  const items = await Notification.find().sort({ createdAt: -1 }).limit(100).lean();
  const uid = String(req.user.id);
  const out = items.map((n) => ({ ...n, read: (n.readBy || []).some((x) => String(x) === uid), readBy: undefined }));
  res.json({ items: out, unread: out.filter((n) => !n.read).length });
}));

router.patch('/notifications/read-all', auth, wrap(async (req, res) => {
  await Notification.updateMany({ readBy: { $ne: req.user.id } }, { $addToSet: { readBy: req.user.id } });
  res.json({ ok: true });
}));

router.patch('/notifications/:id/read', auth, wrap(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id }, { $addToSet: { readBy: req.user.id } });
  res.json({ ok: true });
}));

module.exports = router;