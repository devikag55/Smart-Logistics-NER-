// Route planning, dispatch and Emergency Mode.
const router = require('express').Router();
const Vehicle = require('../models/Vehicle');
const Supply = require('../models/Supply');
const { auth, allow } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { resolvePlace } = require('../data/places');
const { haversineKm } = require('../utils/geo');
const { planRoutes } = require('../services/planner');
const { dispatchVehicle } = require('../services/dispatch');
const { notify } = require('../services/notify');

router.use(auth);

function mustPlace(v, label) {
  const p = resolvePlace(v);
  if (!p) throw httpError(400, `Unknown ${label}: "${v}"`);
  return p;
}

// GET /api/routes/plan?from=Guwahati&to=Shillong   (names or "lat,lng")
router.get(
  '/plan',
  wrap(async (req, res) => {
    const src = mustPlace(req.query.from, 'origin');
    const dst = mustPlace(req.query.to, 'destination');
    if (src.lat === dst.lat && src.lng === dst.lng) throw httpError(400, 'Origin and destination are the same');
    res.json(await planRoutes(src, dst));
  })
);

// body: { vehicleId, route, destination, start, cargo, priority, supplyId }
router.post(
  '/dispatch',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    const { vehicleId, route, start, cargo, priority, supplyId } = req.body;
    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) throw httpError(404, 'Vehicle not found');
    if (['Maintenance'].includes(vehicle.status)) throw httpError(400, 'Vehicle is under maintenance');
    const destination = mustPlace(req.body.destination, 'destination');
    const source = mustPlace(req.body.source, 'origin');
    const r = await dispatchVehicle(vehicle, { route, source, destination, start: start !== false, cargo, priority, supplyId });
    res.status(201).json({ vehicle: r.vehicle, delivery: r.delivery, rerouted: r.rerouted });
  })
);

/**
 * Emergency mode: nearest AVAILABLE vehicles -> plan each -> pick fastest route that is not blocked.
 * body: { destination, cargoType: 'Medicine'|'Food', dispatch: bool, vehicleId? }
 */
router.post(
  '/emergency',
  allow('admin', 'dispatcher'),
  wrap(async (req, res) => {
    const dest = mustPlace(req.body.destination, 'destination');
    const cargoType = ['Medicine', 'Food'].includes(req.body.cargoType) ? req.body.cargoType : 'Medicine';

    let vehicles = await Vehicle.find({ status: 'Available' });
    if (req.body.vehicleId) vehicles = vehicles.filter((v) => String(v._id) === req.body.vehicleId);
    if (!vehicles.length) throw httpError(404, 'No available vehicle right now');
    vehicles = vehicles
      .map((v) => ({ v, d: haversineKm(v.currentLocation, dest) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);

    const candidates = [];
    for (const { v, d } of vehicles) {
      const plan = await planRoutes(v.currentLocation, dest);
      const open = plan.routes.filter((r) => !r.blocked);
      const pool = open.length ? open : plan.routes;
      // emergencies value time most, but still avoid dangerous roads
      const score = (r) => r.adjustedDurationMin + r.riskScore * 2;
      const best = pool.reduce((a, b) => (score(b) < score(a) ? b : a));
      candidates.push({
        vehicle: {
          id: v._id,
          vehicleNumber: v.vehicleNumber,
          driverName: v.driverName,
          type: v.type,
          loadCapacity: v.loadCapacity,
          location: v.currentLocation,
        },
        straightLineKm: Math.round(d * 10) / 10,
        route: best,
        alternatives: plan.routes.length - 1,
        provider: plan.provider,
        score: score(best) + (best.blocked ? 100000 : 0),
      });
    }
    candidates.sort((a, b) => a.score - b.score);

    const stock = await Supply.aggregate([
      { $match: { category: cargoType, status: 'Stocked' } },
      { $group: { _id: '$unit', quantity: { $sum: '$quantity' }, items: { $sum: 1 } } },
    ]);

    let dispatched = null;
    if (req.body.dispatch) {
      const top = candidates[0];
      if (top.route.blocked) throw httpError(409, 'Every route to that destination is blocked - cannot dispatch');
      const v = await Vehicle.findById(top.vehicle.id);
      const r = await dispatchVehicle(v, {
        route: top.route,
        source: v.currentLocation,
        destination: dest,
        start: true,
        cargo: `EMERGENCY: ${cargoType}`,
        priority: 'Emergency',
      });
      dispatched = { vehicle: r.vehicle, delivery: r.delivery };
      await notify({
        kind: 'delivery',
        severity: 'critical',
        key: 'emergency_dispatch',
        vars: { vehicle: v.vehicleNumber, cargo: cargoType, place: dest.name },
      });
    }
    res.json({ destination: dest, cargoType, candidates, stock, dispatched });
  })
);

module.exports = router;