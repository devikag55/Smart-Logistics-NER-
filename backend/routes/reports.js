// Field reports from drivers / people on the ground (supports offline re-sync via clientId).
const router = require('express').Router();
const FieldReport = require('../models/FieldReport');
const upload = require('../middleware/upload');
const { auth, allow } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { emit } = require('../utils/events');
const { createIncident } = require('../services/incidentService');
const { notify, logActivity } = require('../services/notify');
const Incident = require('../models/Incident');

router.use(auth);

router.get(
  '/',
  wrap(async (req, res) => {
    const q = {};
    if (req.query.status && req.query.status !== 'All') q.status = req.query.status;
    if (req.user.role === 'driver') q.reporter = req.user.id; // drivers only see their own
    res.json(await FieldReport.find(q).sort({ createdAt: -1 }).limit(300));
  })
);

router.post(
  '/',
  upload.single('photo'),
  wrap(async (req, res) => {
    const b = req.body;
    const lat = Number(b.lat);
    const lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw httpError(400, 'Location is required');
    if (!Incident.TYPES.includes(b.type)) throw httpError(400, 'Invalid incident type');

    if (b.clientId) {
      const dup = await FieldReport.findOne({ clientId: b.clientId });
      if (dup) return res.status(200).json(dup); // already synced earlier - idempotent
    }
    const report = await FieldReport.create({
      clientId: b.clientId || undefined,
      type: b.type,
      description: b.description || '',
      severity: ['Low', 'Medium', 'High', 'Critical'].includes(b.severity) ? b.severity : 'Medium',
      location: { name: b.locationName || '', lat, lng },
      photo: req.file ? `/uploads/${req.file.filename}` : undefined,
      reporter: req.user.id,
      reporterName: req.user.name,
      submittedOffline: b.submittedOffline === 'true',
      capturedAt: b.capturedAt ? new Date(b.capturedAt) : new Date(),
    });
    await logActivity(`Field report: ${report.type} near ${report.location.name || `${lat.toFixed(2)}, ${lng.toFixed(2)}`} by ${req.user.name}`, 'report');
    emit('refresh', { scope: 'reports' });
    res.status(201).json(report);
  })
);

// Admin verifies -> becomes a real incident (this updates route risk, dashboard, notifications)
router.patch(
  '/:id/verify',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    const report = await FieldReport.findById(req.params.id);
    if (!report) throw httpError(404, 'Report not found');
    if (report.status !== 'Pending') throw httpError(400, `Report already ${report.status.toLowerCase()}`);
    const incident = await createIncident(
      {
        type: report.type,
        description: report.description,
        severity: req.body.severity || report.severity,
        blocksRoad: req.body.blocksRoad,
        locationName: report.location.name,
        lat: report.location.lat,
        lng: report.location.lng,
        source: 'Field Report',
      },
      report.reporterName || 'Field reporter',
      report.photo ? [report.photo] : []
    );
    report.status = 'Verified';
    report.incident = incident._id;
    report.reviewNote = req.body.note || '';
    await report.save();
    await notify({
      kind: 'incident',
      severity: 'info',
      key: 'report_verified',
      vars: { type: report.type, place: incident.location.name },
    });
    emit('refresh', { scope: 'reports' });
    res.json({ report, incident });
  })
);

router.patch(
  '/:id/reject',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    const report = await FieldReport.findById(req.params.id);
    if (!report) throw httpError(404, 'Report not found');
    if (report.status !== 'Pending') throw httpError(400, `Report already ${report.status.toLowerCase()}`);
    report.status = 'Rejected';
    report.reviewNote = req.body.note || '';
    await report.save();
    emit('refresh', { scope: 'reports' });
    res.json(report);
  })
);

module.exports = router;