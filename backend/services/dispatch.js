const Delivery = require('../models/Delivery');
const Supply = require('../models/Supply');
const { decimate } = require('../utils/geo');
const { nearestDistrict } = require('../data/districts');
const { httpError } = require('../utils/http');
const { emit } = require('../utils/events');
const { logActivity } = require('./notify');
const { broadcastStats } = require('./stats');
const { planRoutes } = require('./planner');

const looksLikeCoords = (s) => /^-?\d/.test(String(s || ''));

/**
 * Put a vehicle on a route. If it already has an open delivery this is a RE-ROUTE
 * (the same delivery is updated instead of creating a new one).
 */
async function dispatchVehicle(vehicle, opts) {
  const { route, source, destination, start = true, cargo, priority = 'Normal', supplyId, silent = false } = opts;
  if (!route || !Array.isArray(route.coords)) throw httpError(400, 'Route geometry is missing');
  if (route.blocked) throw httpError(400, 'That route is blocked by an active incident - choose another route');

  const coords = decimate(
    route.coords.map((c) => [Number(c[0]), Number(c[1])]).filter((c) => Number.isFinite(c[0]) && Number.isFinite(c[1])),
    600
  );
  if (coords.length < 2) throw httpError(400, 'Route geometry is invalid');

  const existing = await Delivery.findOne({ vehicle: vehicle._id, status: { $in: ['Scheduled', 'In Transit'] } });
  const rerouted = !!existing;

  const srcName = looksLikeCoords(source.name) ? `Near ${nearestDistrict(source.lat, source.lng).name}` : source.name;
  vehicle.currentLocation = { name: srcName, lat: source.lat, lng: source.lng };
  vehicle.destination = { name: destination.name, lat: destination.lat, lng: destination.lng };
  vehicle.route = {
    coords,
    distanceKm: route.distanceKm,
    durationMin: route.durationMin,
    adjustedDurationMin: route.adjustedDurationMin || route.durationMin,
    riskScore: route.riskScore || 0,
    riskLevel: route.riskLevel || 'Low',
    baseRisk: route.baseRisk || 0,
    estimated: !!route.estimated,
  };
  vehicle.routeIndex = 0;
  vehicle.traveledKm = 0;
  vehicle.progress = 0;
  vehicle.etaMin = vehicle.route.adjustedDurationMin;
  vehicle.riskScore = vehicle.route.riskScore;
  vehicle.riskLevel = vehicle.route.riskLevel;
  vehicle.routeBlocked = false;
  vehicle.status = start ? 'In Transit' : 'Scheduled';
  vehicle.cargo = cargo || vehicle.cargo || 'General cargo';
  if (!rerouted) vehicle.wasDelayed = false;
  vehicle.startedAt = start ? new Date() : undefined;
  vehicle.lastUpdated = new Date();
  await vehicle.save();

  const delivery = existing || new Delivery({ vehicle: vehicle._id });
  delivery.vehicleNumber = vehicle.vehicleNumber;
  delivery.driverName = vehicle.driverName;
  delivery.destination = vehicle.destination;
  delivery.cargo = vehicle.cargo;
  delivery.priority = priority;
  delivery.status = start ? 'In Transit' : 'Scheduled';
  delivery.distanceKm = route.distanceKm;
  delivery.riskScore = vehicle.riskScore;
  delivery.riskLevel = vehicle.riskLevel;
  delivery.startedAt = start ? new Date() : undefined;
  if (!rerouted) {
    delivery.source = { name: srcName, lat: source.lat, lng: source.lng };
    delivery.plannedDurationMin = vehicle.route.adjustedDurationMin;
  } else {
    delivery.rerouted = true;
  }
  if (supplyId) {
    delivery.supply = supplyId;
    await Supply.updateOne({ _id: supplyId }, { status: 'Dispatched', vehicleNumber: vehicle.vehicleNumber });
  }
  await delivery.save();

  if (!silent) {
    await logActivity(
      `${vehicle.vehicleNumber} ${rerouted ? 're-routed' : 'dispatched'}: ${srcName} → ${destination.name} (${route.distanceKm} km, risk ${vehicle.riskLevel})`,
      'route'
    );
    emit('refresh', { scope: 'vehicles' });
    emit('refresh', { scope: 'deliveries' });
    emit('refresh', { scope: 'supplies' });
    await broadcastStats();
  }
  return { vehicle, delivery, rerouted };
}

/** Used by the vehicle form: plan the recommended route automatically, then dispatch. */
async function autoDispatch(vehicle, destination, start = true, extra = {}) {
  const plan = await planRoutes(vehicle.currentLocation, destination);
  const best = plan.routes.find((r) => r.id === plan.recommendedId);
  if (best.blocked) throw httpError(409, 'Every route to that destination is currently blocked');
  return dispatchVehicle(vehicle, { route: best, source: vehicle.currentLocation, destination, start, ...extra });
}

/** Take a vehicle off its route (cancel delivery) and set a new idle status. */
async function releaseVehicle(vehicle, newStatus) {
  await Delivery.updateMany(
    { vehicle: vehicle._id, status: { $in: ['Scheduled', 'In Transit'] } },
    { status: 'Cancelled' }
  );
  vehicle.status = newStatus;
  vehicle.route = null;
  vehicle.destination = undefined;
  vehicle.progress = 0;
  vehicle.traveledKm = 0;
  vehicle.routeIndex = 0;
  vehicle.etaMin = 0;
  vehicle.riskScore = 0;
  vehicle.riskLevel = 'Low';
  vehicle.routeBlocked = false;
}

module.exports = { dispatchVehicle, autoDispatch, releaseVehicle };