const router = require('express').Router();
const Vehicle = require('../models/Vehicle');
const Delivery = require('../models/Delivery');
const { auth, allow } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { resolvePlace } = require('../data/places');
const { emit } = require('../utils/events');
const { nearestIndex, cumulativeKm } = require('../utils/geo');
const { nearestDistrict } = require('../data/districts');
const { logActivity } = require('../services/notify');
const { broadcastStats } = require('../services/stats');
const { autoDispatch, releaseVehicle } = require('../services/dispatch');

router.use(auth);

const changed = async () => {
  emit('refresh', { scope: 'vehicles' });
  await broadcastStats();
};

router.get(
  '/',
  wrap(async (req, res) => {
    const q = {};
    if (req.query.status && req.query.status !== 'All') q.status = req.query.status;
    if (req.query.search) q.vehicleNumber = new RegExp(String(req.query.search).replace(/[^a-z0-9]/gi, ''), 'i');
    res.json(await Vehicle.find(q).sort({ createdAt: -1 }));
  })
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const v = await Vehicle.findById(req.params.id);
    if (!v) throw httpError(404, 'Vehicle not found');
    res.json(v);
  })
);

router.post(
  '/',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    const b = req.body;
    const loc = resolvePlace(b.currentLocation);
    if (!loc) throw httpError(400, 'Choose a valid current location');
    const status = b.status || 'Available';
    const dest = b.destination ? resolvePlace(b.destination) : null;
    if (['In Transit', 'Scheduled'].includes(status) && !dest) throw httpError(400, 'A destination is required for In Transit / Scheduled vehicles');

    const vehicle = await Vehicle.create({
      vehicleNumber: b.vehicleNumber,
      driverName: b.driverName,
      type: b.type,
      loadCapacity: b.loadCapacity,
      currentLocation: loc,
      status: ['In Transit', 'Scheduled'].includes(status) ? 'Available' : status,
      cargo: b.cargo || '',
    });
    try {
      if (['In Transit', 'Scheduled'].includes(status)) await autoDispatch(vehicle, dest, status === 'In Transit');
    } catch (e) {
      await Vehicle.deleteOne({ _id: vehicle._id }); // do not leave a half-created vehicle
      throw e;
    }
    await logActivity(`Vehicle ${vehicle.vehicleNumber} registered at ${loc.name}`, 'vehicle');
    await changed();
    res.status(201).json(await Vehicle.findById(vehicle._id));
  })
);

router.put(
  '/:id',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    const v = await Vehicle.findById(req.params.id);
    if (!v) throw httpError(404, 'Vehicle not found');
    const b = req.body;
    if (b.vehicleNumber !== undefined) v.vehicleNumber = b.vehicleNumber;
    if (b.driverName !== undefined) v.driverName = b.driverName;
    if (b.type !== undefined) v.type = b.type;
    if (b.loadCapacity !== undefined) v.loadCapacity = b.loadCapacity;

    const onTrip = ['In Transit', 'Scheduled', 'Delayed'].includes(v.status);
    const wanted = b.status || v.status;

    if (!onTrip && b.currentLocation) {
      const loc = resolvePlace(b.currentLocation);
      if (!loc) throw httpError(400, 'Choose a valid current location');
      v.currentLocation = loc;
    }

    if (['Available', 'Maintenance'].includes(wanted) && (onTrip || v.status !== wanted)) {
      await releaseVehicle(v, wanted); // cancels any open delivery
    } else if (['In Transit', 'Scheduled'].includes(wanted) && b.destination) {
      const dest = resolvePlace(b.destination);
      if (!dest) throw httpError(400, 'Choose a valid destination');
      if (v.status !== wanted || !v.destination || v.destination.name !== dest.name) {
        await v.save();
        await autoDispatch(v, dest, wanted === 'In Transit');
      }
    }
    await v.save();
    await logActivity(`Vehicle ${v.vehicleNumber} updated`, 'vehicle');
    await changed();
    res.json(await Vehicle.findById(v._id));
  })
);

// Scheduled -> In Transit
router.patch(
  '/:id/start',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    const v = await Vehicle.findById(req.params.id);
    if (!v || v.status !== 'Scheduled') throw httpError(400, 'Only a Scheduled vehicle can be started');
    v.status = 'In Transit';
    v.startedAt = new Date();
    await v.save();
    await Delivery.updateOne({ vehicle: v._id, status: 'Scheduled' }, { status: 'In Transit', startedAt: new Date() });
    await logActivity(`${v.vehicleNumber} started its journey to ${v.destination.name}`, 'vehicle');
    emit('refresh', { scope: 'deliveries' });
    await changed();
    res.json(v);
  })
);

router.delete(
  '/:id',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    const v = await Vehicle.findById(req.params.id);
    if (!v) throw httpError(404, 'Vehicle not found');
    await Delivery.updateMany({ vehicle: v._id, status: { $in: ['Scheduled', 'In Transit'] } }, { status: 'Cancelled' });
    await v.deleteOne();
    await logActivity(`Vehicle ${v.vehicleNumber} deleted`, 'vehicle');
    emit('refresh', { scope: 'deliveries' });
    await changed();
    res.json({ ok: true });
  })
);

// Real GPS fix from a device / driver phone. Overrides the simulator for 60 s after each fix.
router.post(
  '/:id/location',
  wrap(async (req, res) => {
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw httpError(400, 'lat and lng are required');
    const v = await Vehicle.findById(req.params.id);
    if (!v) throw httpError(404, 'Vehicle not found');
    v.gpsMode = 'live';
    v.lastGpsAt = new Date();
    v.lastUpdated = new Date();
    v.currentLocation = { name: `Near ${nearestDistrict(lat, lng).name}`, lat, lng };
    if (v.route && v.route.coords) {
      const { index } = nearestIndex(v.route.coords, lat, lng);
      const cum = cumulativeKm(v.route.coords);
      v.routeIndex = index;
      v.traveledKm = cum[index];
      v.progress = Math.round((cum[index] / (cum[cum.length - 1] || 1)) * 100);
      v.etaMin = Math.round((1 - v.progress / 100) * (v.route.adjustedDurationMin || v.route.durationMin));
    }
    await v.save();
    emit('positions', [
      { id: String(v._id), lat, lng, locationName: v.currentLocation.name, progress: v.progress, etaMin: v.etaMin, status: v.status },
    ]);
    res.json({ ok: true });
  })
);

router.post(
  '/:id/gps-off',
  wrap(async (req, res) => {
    await Vehicle.updateOne({ _id: req.params.id }, { gpsMode: 'simulated', lastGpsAt: null });
    res.json({ ok: true });
  })
);

module.exports = router;