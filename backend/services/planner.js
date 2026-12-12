// AI route intelligence: candidate routes (OSRM) -> weather + incident + terrain risk -> safest feasible route.
const Incident = require('../models/Incident');
const { decimate, overlapRatio, samplePoints, haversineKm } = require('../utils/geo');
const { getForPoints } = require('../utils/weather');
const { assessRoute } = require('../utils/risk');
const { nearestDistrict } = require('../data/districts');

const toRad = (d) => (d * Math.PI) / 180;
const osrmBase = () => process.env.OSRM_URL || 'https://router.project-osrm.org';

async function osrm(points, wantAlternatives) {
  const path = points.map((p) => `${p.lng},${p.lat}`).join(';');
  const url = `${osrmBase()}/route/v1/driving/${path}?alternatives=${wantAlternatives ? 3 : 'false'}&overview=full&geometries=geojson&steps=false`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
  const j = await res.json();
  if (j.code !== 'Ok' || !j.routes || !j.routes.length) throw new Error(`OSRM ${j.code}`);
  return j.routes.map((r) => ({
    coords: decimate(r.geometry.coordinates.map(([lng, lat]) => [lat, lng]), 400),
    distanceKm: r.distance / 1000,
    durationMin: r.duration / 60,
    estimated: false,
  }));
}

// Fallback when the routing service is unreachable: straight line stretched by a road factor.
function estimatedRoute(src, dst) {
  const n = 40;
  const coords = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    coords.push([src.lat + (dst.lat - src.lat) * t, src.lng + (dst.lng - src.lng) * t]);
  }
  const km = haversineKm(src, dst) * 1.35;
  return { coords, distanceKm: km, durationMin: (km / 35) * 60, estimated: true };
}

// Try two sideways via-points to create genuinely different alternatives
async function detourRoutes(src, dst, base) {
  const mid = base.coords[Math.floor(base.coords.length / 2)];
  const straight = haversineKm(src, dst);
  const off = Math.min(40, Math.max(8, straight * 0.2));
  const dx = (dst.lng - src.lng) * Math.cos(toRad(src.lat));
  const dy = dst.lat - src.lat;
  const n = Math.hypot(dx, dy) || 1;
  const px = -dy / n;
  const py = dx / n;
  const cosMid = Math.cos(toRad(mid[0]));
  const vias = [1, -1].map((s) => ({
    lat: mid[0] + (s * py * off) / 111.195,
    lng: mid[1] + (s * px * off) / (111.195 * cosMid),
  }));
  const out = [];
  for (const v of vias) {
    try {
      const [r] = await osrm([src, v, dst], false);
      if (r.distanceKm <= base.distanceKm * 2.2) out.push(r);
    } catch {
      /* ignore - via point may not be routable */
    }
  }
  return out;
}

async function assessAll(raws, incidents) {
  const samples = raws.map((r) => samplePoints(r.coords, 5));
  const wx = await getForPoints(samples.flat());
  let k = 0;
  return raws.map((r, i) => {
    const w = wx.slice(k, k + samples[i].length);
    k += samples[i].length;
    return { ...r, ...assessRoute(r, incidents, w) };
  });
}

async function planRoutes(src, dst) {
  const incidents = await Incident.find({ status: 'Active' }).lean();
  let provider = 'osrm';
  let raws;
  try {
    raws = await osrm([src, dst], true);
  } catch (e) {
    console.warn('[planner] routing service unavailable, using estimate:', e.message);
    provider = 'estimated';
    raws = [estimatedRoute(src, dst)];
  }

  let routes = await assessAll(raws, incidents);

  // too few options, or everything is blocked -> look for a real detour
  if (provider === 'osrm' && (routes.length < 2 || routes.every((r) => r.blocked))) {
    const extra = [];
    for (const d of await detourRoutes(src, dst, raws[0])) {
      const all = raws.concat(extra);
      if (all.every((e) => overlapRatio(d.coords, e.coords) < 0.8)) extra.push(d);
    }
    if (extra.length) routes = routes.concat(await assessAll(extra, incidents));
  }

  // ---- rank: safest feasible route, with a time penalty so we don't pick absurd detours
  const minAdj = Math.max(1, Math.min(...routes.map((r) => r.adjustedDurationMin)));
  const feasible = routes.filter((r) => !r.blocked);
  const pool = feasible.length ? feasible : routes;
  const score = (r) => r.riskScore + 30 * Math.min(1, (r.adjustedDurationMin - minAdj) / minAdj);
  const best = pool.reduce((a, b) => (score(b) < score(a) ? b : a));
  const safest = pool.reduce((a, b) => (b.riskScore < a.riskScore ? b : a));
  const fastest = routes.reduce((a, b) => (b.adjustedDurationMin < a.adjustedDurationMin ? b : a));
  const shortest = routes.reduce((a, b) => (b.distanceKm < a.distanceKm ? b : a));

  const out = routes.map((r, i) => {
    const mid = r.coords[Math.floor(r.coords.length / 2)];
    const tags = [];
    if (r === safest) tags.push('Safest');
    if (r === fastest) tags.push('Fastest');
    if (r === shortest) tags.push('Shortest');
    return {
      id: `r${i + 1}`,
      name: `Route ${String.fromCharCode(65 + i)} · via ${nearestDistrict(mid[0], mid[1]).name}`,
      distanceKm: Math.round(r.distanceKm * 10) / 10,
      durationMin: Math.round(r.durationMin),
      adjustedDurationMin: r.adjustedDurationMin,
      riskScore: r.riskScore,
      riskLevel: r.riskLevel,
      baseRisk: r.baseRisk,
      blocked: r.blocked,
      blockers: r.blockers,
      nearby: r.nearby,
      weather: r.weather,
      estimated: r.estimated,
      coords: r.coords,
      tags,
      recommended: r === best,
    };
  });
  out.sort((a, b) => Number(b.recommended) - Number(a.recommended) || a.riskScore - b.riskScore);

  return {
    source: src,
    destination: dst,
    provider,
    routes: out,
    recommendedId: out.find((r) => r.recommended).id,
    shortestId: out.find((r) => r.tags.includes('Shortest')).id,
    noFeasibleRoute: feasible.length === 0,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { planRoutes };