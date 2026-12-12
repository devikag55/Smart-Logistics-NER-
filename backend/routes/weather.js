const router = require('express').Router();
const { auth } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { PLACES } = require('../data/places');
const { getForPoints } = require('../utils/weather');
const Incident = require('../models/Incident');
const { distToPolylineKm } = require('../utils/geo');

router.use(auth);

const STATIONS = [
  'Guwahati', 'Shillong', 'Imphal', 'Kohima', 'Aizawl', 'Agartala', 'Itanagar', 'Gangtok',
  'Dibrugarh', 'Silchar', 'Tezpur', 'Tura', 'Tawang', 'Cherrapunji', 'Siliguri (Gateway)',
];

router.get(
  '/overview',
  wrap(async (req, res) => {
    const places = PLACES.filter((p) => STATIONS.includes(p.name));
    const wx = await getForPoints(places.map((p) => ({ lat: p.lat, lng: p.lng })));
    const stations = places.map((p, i) => ({ name: p.name, state: p.state, lat: p.lat, lng: p.lng, ...(wx[i] || {}), available: !!wx[i] }));
    const alerts = stations
      .filter((s) => s.available && (s.level.rank >= 2 || (s.windSpeed || 0) >= 50))
      .map((s) => ({
        place: s.name,
        severity: s.level.rank >= 3 ? 'critical' : 'warning',
        message:
          s.level.rank >= 2
            ? `${s.level.label} rainfall expected: ${Math.round(s.rain24h)} mm in the next 24 h`
            : `Strong winds: ${Math.round(s.windSpeed)} km/h`,
      }))
      .sort((a, b) => (a.severity === 'critical' ? -1 : 1) - (b.severity === 'critical' ? -1 : 1));
    res.json({ updatedAt: new Date().toISOString(), available: stations.some((s) => s.available), stations, alerts });
  })
);

router.get(
  '/point',
  wrap(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw httpError(400, 'lat and lng required');
    const [w] = await getForPoints([{ lat, lng }]);
    if (!w) throw httpError(503, 'Weather service unavailable');
    res.json(w);
  })
);

module.exports = router;