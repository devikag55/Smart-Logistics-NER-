const Vehicle = require('../models/Vehicle');
const Incident = require('../models/Incident');
const Delivery = require('../models/Delivery');
const { emit } = require('../utils/events');
const { incidentImpact, levelFor } = require('../utils/risk');
const { notify } = require('./notify');

const ACTIVE_ROUTE_STATUSES = ['In Transit', 'Scheduled', 'Delayed'];

async function computeStats() {
  const [vehicles, incidents, scheduledDeliveries] = await Promise.all([
    Vehicle.find({}, 'status riskScore routeBlocked').lean(),
    Incident.find({ status: 'Active' }, 'severity blocksRoad').lean(),
    Delivery.countDocuments({ status: 'Scheduled' }),
  ]);
  const onRoute = vehicles.filter((v) => ACTIVE_ROUTE_STATUSES.includes(v.status));
  const safe = onRoute.filter((v) => !v.routeBlocked && (v.riskScore || 0) < 50).length;
  return {
    totalVehicles: vehicles.length,
    activeVehicles: vehicles.filter((v) => ['In Transit', 'Delayed'].includes(v.status)).length,
    inTransit: vehicles.filter((v) => v.status === 'In Transit').length,
    scheduledDeliveries,
    blockedRoads: incidents.filter((i) => i.blocksRoad).length,
    criticalIncidents: incidents.filter((i) => i.severity === 'Critical').length,
    safeRoutePercent: onRoute.length ? Math.round((safe / onRoute.length) * 100) : 100,
    updatedAt: new Date().toISOString(),
  };
}

/** Recompute stats and push them to every open dashboard. Call after ANY change. */
async function broadcastStats() {
  try {
    emit('stats', await computeStats());
  } catch (e) {
    console.warn('[stats] broadcast failed:', e.message);
  }
}

/**
 * Re-evaluate the *remaining* route of every active vehicle against current incidents.
 * Holds vehicles whose road is now blocked and resumes them when the road clears.
 */
async function reassessVehicles() {
  const incidents = await Incident.find({ status: 'Active' }).lean();
  const vehicles = await Vehicle.find({ status: { $in: ACTIVE_ROUTE_STATUSES }, route: { $ne: null } });
  for (const v of vehicles) {
    const remaining = v.route.coords.slice(Math.max(0, v.routeIndex || 0));
    if (remaining.length < 2) continue;
    const imp = incidentImpact(remaining, incidents);
    let score = Math.min(100, Math.round((v.route.baseRisk || 0) + imp.score));
    if (imp.blocked) score = Math.max(score, 85);
    v.riskScore = score;
    v.riskLevel = levelFor(score);
    v.routeBlocked = imp.blocked;

    if (imp.blocked && v.status === 'In Transit') {
      v.status = 'Delayed';
      v.wasDelayed = true;
      await Delivery.updateOne({ vehicle: v._id, status: 'In Transit' }, { delayed: true });
      const b = imp.blockers[0];
      await notify({
        kind: 'route',
        severity: 'critical',
        key: 'vehicle_blocked',
        vars: { vehicle: v.vehicleNumber, type: b.type, place: b.location.name || b.title },
      });
    } else if (!imp.blocked && v.status === 'Delayed') {
      v.status = 'In Transit';
      await notify({ kind: 'route', severity: 'info', key: 'vehicle_resumed', vars: { vehicle: v.vehicleNumber } });
    }
    await v.save();
  }
}

module.exports = { computeStats, broadcastStats, reassessVehicles };