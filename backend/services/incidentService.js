const Incident = require('../models/Incident');
const { nearestDistrict } = require('../data/districts');
const { httpError } = require('../utils/http');
const { emit } = require('../utils/events');
const { notify, logActivity } = require('./notify');
const { reassessVehicles, broadcastStats } = require('./stats');

const DEFAULT_RADIUS = {
  Landslide: 2,
  Flood: 5,
  'Road Blockage': 1,
  'Heavy Rainfall': 15,
  'Damaged Bridge': 1,
  'Infrastructure Problem': 2,
};
const BLOCKING = new Set(['Landslide', 'Road Blockage', 'Damaged Bridge']);
const NOTIF_SEV = { Critical: 'critical', High: 'critical', Medium: 'warning', Low: 'info' };

async function afterChange() {
  await reassessVehicles();
  await broadcastStats();
  emit('refresh', { scope: 'incidents' });
  emit('refresh', { scope: 'vehicles' });
  emit('refresh', { scope: 'districts' });
}

async function createIncident(d, userName, photos = []) {
  const lat = Number(d.lat);
  const lng = Number(d.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw httpError(400, 'Incident location (lat/lng) is required');
  if (!Incident.TYPES.includes(d.type)) throw httpError(400, 'Invalid incident type');
  const severity = ['Low', 'Medium', 'High', 'Critical'].includes(d.severity) ? d.severity : 'Medium';
  const dist = nearestDistrict(lat, lng);

  let blocksRoad;
  if (d.blocksRoad === undefined || d.blocksRoad === '') {
    blocksRoad = BLOCKING.has(d.type) || (d.type === 'Flood' && ['High', 'Critical'].includes(severity));
  } else {
    blocksRoad = d.blocksRoad === true || d.blocksRoad === 'true';
  }

  const placeName = (d.locationName || '').trim() || dist.name;
  const incident = await Incident.create({
    type: d.type,
    title: (d.title || '').trim() || `${d.type} near ${placeName}`,
    description: d.description || '',
    severity,
    location: { name: placeName, lat, lng, district: d.district || dist.name, state: d.state || dist.state },
    blocksRoad,
    radiusKm: DEFAULT_RADIUS[d.type] || 2,
    photos,
    source: d.source || 'Admin',
    reportedBy: userName,
  });

  await notify({
    kind: 'incident',
    severity: NOTIF_SEV[severity],
    key: 'incident_new',
    vars: { type: d.type, place: placeName, severity },
  });
  await logActivity(`${d.type} (${severity}) reported near ${placeName} by ${userName}`, 'incident');
  await afterChange();
  return incident;
}

async function resolveIncident(id, userName) {
  const incident = await Incident.findById(id);
  if (!incident) throw httpError(404, 'Incident not found');
  if (incident.status === 'Resolved') return incident;
  incident.status = 'Resolved';
  incident.resolvedAt = new Date();
  incident.resolvedBy = userName;
  await incident.save();
  await notify({
    kind: 'incident',
    severity: 'info',
    key: 'incident_resolved',
    vars: { type: incident.type, place: incident.location.name },
  });
  await logActivity(`${incident.type} near ${incident.location.name} marked resolved by ${userName}`, 'incident');
  await afterChange();
  return incident;
}

module.exports = { createIncident, resolveIncident, afterChange };