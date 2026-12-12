// District accessibility + AI disruption risk prediction.
const router = require('express').Router();
const Incident = require('../models/Incident');
const { auth } = require('../middleware/auth');
const { wrap } = require('../utils/http');
const { DISTRICTS } = require('../data/districts');
const { getForPoints } = require('../utils/weather');
const { SEV_WEIGHT } = require('../utils/risk');

router.use(['/districts', '/predictions'], auth);

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

// ---------- District accessibility ----------
router.get(
  '/districts',
  wrap(async (req, res) => {
    const [incidents, wx] = await Promise.all([
      Incident.find({ status: 'Active' }).lean(),
      getForPoints(DISTRICTS.map((d) => ({ lat: d.lat, lng: d.lng }))),
    ]);
    const out = DISTRICTS.map((d, i) => {
      const mine = incidents.filter((x) => x.location.district === d.name);
      const blocked = mine.filter((x) => x.blocksRoad).length;
      const critical = mine.filter((x) => x.severity === 'Critical').length;
      const w = wx[i];
      const rainRank = w ? w.level.rank : 0;
      let status = 'Accessible';
      if (blocked >= 2 || (critical >= 1 && blocked >= 1) || rainRank >= 4) status = 'Disrupted';
      else if (mine.length > 0 || rainRank >= 2) status = 'Partially Accessible';
      const reasons = [];
      if (blocked) reasons.push(`${blocked} blocked road${blocked > 1 ? 's' : ''}`);
      if (mine.length - blocked > 0) reasons.push(`${mine.length - blocked} other incident${mine.length - blocked > 1 ? 's' : ''}`);
      if (rainRank >= 2) reasons.push(`${w.level.label} rain forecast (${Math.round(w.rain24h)} mm/24h)`);
      return {
        name: d.name,
        state: d.state,
        lat: d.lat,
        lng: d.lng,
        status,
        activeIncidents: mine.length,
        blockedRoads: blocked,
        rain24h: w ? w.rain24h : null,
        reasons,
      };
    });
    res.json({ weatherAvailable: wx.some(Boolean), districts: out });
  })
);

// ---------- AI risk prediction ----------
// Transparent weighted model (not a trained neural net):
//   p = 0.60 * rain72h/200 * (0.3 + 0.7*susceptibility)      <- forecast rainfall acting on terrain
//     + 0.25 * recent incident pressure (last 30 days)        <- historical signal
//     + 0.15 * 0.5 * susceptibility                           <- baseline terrain exposure
router.get(
  '/predictions',
  wrap(async (req, res) => {
    const since = new Date(Date.now() - 30 * 86400000);
    const [recent, wx] = await Promise.all([
      Incident.find({ createdAt: { $gte: since } }).lean(),
      getForPoints(DISTRICTS.map((d) => ({ lat: d.lat, lng: d.lng }))),
    ]);
    const list = DISTRICTS.map((d, i) => {
      const w = wx[i];
      const rain72 = w ? w.rain72h : 0;
      const susc = Math.max(d.landslide, d.flood);
      const pressure = recent
        .filter((x) => x.location.district === d.name)
        .reduce((s, x) => s + (SEV_WEIGHT[x.severity] || 10) / 24, 0);
      const rainScore = clamp(rain72 / 200);
      const incScore = clamp(pressure / 4);
      const p = clamp(0.6 * rainScore * (0.3 + 0.7 * susc) + 0.25 * incScore + 0.15 * 0.5 * susc);
      const prob = Math.round(p * 100);
      const likely = d.landslide >= d.flood ? 'Landslide' : 'Flood';
      const level = prob < 25 ? 'Low' : prob < 50 ? 'Moderate' : prob < 75 ? 'High' : 'Severe';
      return {
        name: d.name,
        state: d.state,
        lat: d.lat,
        lng: d.lng,
        probability: prob,
        level,
        likelyDisruption: likely,
        factors: {
          rain72h: w ? Math.round(rain72) : null,
          recentIncidents: recent.filter((x) => x.location.district === d.name).length,
          landslideProneness: d.landslide,
          floodProneness: d.flood,
        },
        advisory:
          level === 'Severe' || level === 'High'
            ? `Avoid non-essential movement; pre-position supplies outside ${d.name}.`
            : level === 'Moderate'
              ? 'Monitor closely; keep alternate routes ready.'
              : 'Normal operations.',
      };
    }).sort((a, b) => b.probability - a.probability);
    res.json({ weatherAvailable: wx.some(Boolean), generatedAt: new Date().toISOString(), predictions: list });
  })
);

module.exports = router;