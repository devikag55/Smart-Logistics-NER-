const router = require('express').Router();
const Incident = require('../models/Incident');
const upload = require('../middleware/upload');
const { auth, allow } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { createIncident, resolveIncident, afterChange } = require('../services/incidentService');

router.use(auth);

// GET /api/incidents?status=Active|Resolved|All&type=&severity=
router.get(
  '/',
  wrap(async (req, res) => {
    const q = {};
    const status = req.query.status || 'Active';
    if (status !== 'All') q.status = status;
    if (req.query.type && req.query.type !== 'All') q.type = req.query.type;
    if (req.query.severity && req.query.severity !== 'All') q.severity = req.query.severity;
    res.json(await Incident.find(q).sort({ createdAt: -1 }).limit(500));
  })
);

router.post(
  '/',
  upload.array('photos', 4),
  wrap(async (req, res) => {
    const photos = (req.files || []).map((f) => `/uploads/${f.filename}`);
    const incident = await createIncident({ ...req.body, source: 'Admin' }, req.user.name, photos);
    res.status(201).json(incident);
  })
);

router.patch(
  '/:id/resolve',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    res.json(await resolveIncident(req.params.id, req.user.name));
  })
);

router.delete(
  '/:id',
  allow('admin'),
  wrap(async (req, res) => {
    const inc = await Incident.findByIdAndDelete(req.params.id);
    if (!inc) throw httpError(404, 'Incident not found');
    await afterChange();
    res.json({ ok: true });
  })
);

module.exports = router;