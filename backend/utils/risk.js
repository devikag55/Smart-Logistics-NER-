// Explainable route-risk engine: incidents + weather + terrain  ->  0..100 risk score.
const { distToPolylineKm, samplePoints } = require('./geo');
const { nearestDistrict } = require('../data/districts');

const SEV_WEIGHT = { Low: 6, Medium: 14, High: 24, Critical: 36 };
const SEV_DELAY_MIN = { Low: 5, Medium: 10, High: 20, Critical: 40 };
const ON_ROUTE_KM = 1.5; // incident this close to the road centre-line is "on the route"

const round1 = (n) => Math.round(n * 10) / 10;

function levelFor(score) {
  if (score < 25) return 'Low';
  if (score < 50) return 'Moderate';
  if (score < 75) return 'High';
  return 'Severe';
}

/** Impact of active incidents on a polyline of [lat,lng] */
function incidentImpact(coords, incidents) {
  let score = 0;
  let delayMin = 0;
  let blocked = false;
  const blockers = [];
  const nearby = [];
  for (const inc of incidents) {
    if (inc.status !== 'Active' || !inc.location) continue;
    const d = distToPolylineKm(inc.location, coords);
    const radius = inc.radiusKm || 2;
    if (d > ON_ROUTE_KM + radius) continue;
    const onRoute = d <= ON_ROUTE_KM;
    const proximity = onRoute ? 1 : Math.max(0, 1 - (d - ON_ROUTE_KM) / radius);
    score += (SEV_WEIGHT[inc.severity] || 10) * proximity;
    const summary = {
      id: String(inc._id),
      type: inc.type,
      title: inc.title,
      severity: inc.severity,
      distanceKm: round1(d),
      onRoute,
      blocksRoad: !!inc.blocksRoad,
      location: { name: inc.location.name, lat: inc.location.lat, lng: inc.location.lng },
    };
    nearby.push(summary);
    if (onRoute) {
      if (inc.blocksRoad) {
        blocked = true;
        blockers.push(summary);
        score += 35;
      } else {
        delayMin += SEV_DELAY_MIN[inc.severity] || 10;
      }
    }
  }
  return { score, delayMin, blocked, blockers, nearby };
}

/** Terrain exposure from the districts the route passes through (0..12 points) */
function terrainRisk(coords) {
  const pts = samplePoints(coords, 8);
  const vals = pts.map((p) => {
    const d = nearestDistrict(p.lat, p.lng);
    return Math.max(d.landslide, d.flood * 0.6);
  });
  return (vals.reduce((a, b) => a + b, 0) / vals.length) * 12;
}

/** weatherSamples: array of weather objects (nullable) at points along the route */
function weatherImpact(weatherSamples) {
  const ok = weatherSamples.filter(Boolean);
  if (!ok.length) return { factor: 0, risk: 0, maxRain24h: null, maxWind: null, available: false };
  const f = ok.map((w) => Math.min(1, (w.rain24h || 0) / 115.5) + ((w.windSpeed || 0) > 50 ? 0.1 : 0));
  const max = Math.max(...f);
  const avg = f.reduce((a, b) => a + b, 0) / f.length;
  const factor = Math.min(1, 0.7 * max + 0.3 * avg);
  return {
    factor,
    risk: factor * 30,
    maxRain24h: round1(Math.max(...ok.map((w) => w.rain24h || 0))),
    maxWind: round1(Math.max(...ok.map((w) => w.windSpeed || 0))),
    available: true,
  };
}

/** Full assessment of one candidate route */
function assessRoute(route, incidents, weatherSamples) {
  const inc = incidentImpact(route.coords, incidents);
  const wx = weatherImpact(weatherSamples);
  const base = wx.risk + terrainRisk(route.coords);
  let score = Math.min(100, Math.round(base + inc.score));
  if (inc.blocked) score = Math.max(score, 85);
  const adjusted = Math.round(route.durationMin * (1 + 0.6 * wx.factor) + inc.delayMin);
  return {
    riskScore: score,
    riskLevel: levelFor(score),
    baseRisk: Math.round(base),
    blocked: inc.blocked,
    blockers: inc.blockers,
    nearby: inc.nearby,
    adjustedDurationMin: adjusted,
    weather: {
      available: wx.available,
      maxRain24h: wx.maxRain24h,
      maxWind: wx.maxWind,
      slowdownPct: Math.round(wx.factor * 60),
    },
  };
}

module.exports = { assessRoute, incidentImpact, levelFor, SEV_WEIGHT };