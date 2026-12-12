// Small geometry toolkit. Routes are arrays of [lat, lng].
const toRad = (d) => (d * Math.PI) / 180;
const KM_PER_DEG = 111.195;

function haversineKm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
}

// distance from point P to segment AB, in km (local equirectangular projection - fine at this scale)
function distPointToSegKm(plat, plng, alat, alng, blat, blng) {
  const cx = Math.cos(toRad((alat + blat) / 2));
  const px = plng * cx * KM_PER_DEG;
  const py = plat * KM_PER_DEG;
  const ax = alng * cx * KM_PER_DEG;
  const ay = alat * KM_PER_DEG;
  const bx = blng * cx * KM_PER_DEG;
  const by = blat * KM_PER_DEG;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function distToPolylineKm(p, coords) {
  if (!coords || coords.length === 0) return Infinity;
  if (coords.length === 1) return haversineKm(p, { lat: coords[0][0], lng: coords[0][1] });
  let best = Infinity;
  for (let i = 0; i < coords.length - 1; i++) {
    const d = distPointToSegKm(p.lat, p.lng, coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

function cumulativeKm(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    cum.push(
      cum[i - 1] +
        haversineKm({ lat: coords[i - 1][0], lng: coords[i - 1][1] }, { lat: coords[i][0], lng: coords[i][1] })
    );
  }
  return cum;
}

// Reduce number of vertices (keeps first and last)
function decimate(coords, max = 400) {
  if (coords.length <= max) return coords;
  const step = (coords.length - 1) / (max - 1);
  const out = [];
  for (let i = 0; i < max - 1; i++) out.push(coords[Math.round(i * step)]);
  out.push(coords[coords.length - 1]);
  return out;
}

// Position after travelling `km` along the polyline
function pointAtKm(coords, cum, km) {
  const total = cum[cum.length - 1];
  if (km <= 0) return { lat: coords[0][0], lng: coords[0][1], index: 0 };
  if (km >= total) {
    const l = coords.length - 1;
    return { lat: coords[l][0], lng: coords[l][1], index: l };
  }
  let i = 1;
  while (i < cum.length && cum[i] < km) i++;
  const seg = cum[i] - cum[i - 1] || 1e-9;
  const t = (km - cum[i - 1]) / seg;
  return {
    lat: coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t,
    lng: coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t,
    index: i - 1,
  };
}

function nearestIndex(coords, lat, lng) {
  let bi = 0;
  let bd = Infinity;
  for (let i = 0; i < coords.length; i++) {
    const d = haversineKm({ lat, lng }, { lat: coords[i][0], lng: coords[i][1] });
    if (d < bd) {
      bd = d;
      bi = i;
    }
  }
  return { index: bi, distKm: bd };
}

// evenly spaced sample points along a route
function samplePoints(coords, n) {
  if (coords.length <= n) return coords.map((c) => ({ lat: c[0], lng: c[1] }));
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = coords[Math.round((i * (coords.length - 1)) / (n - 1))];
    out.push({ lat: c[0], lng: c[1] });
  }
  return out;
}

// fraction of A's sampled points lying within `thresholdKm` of polyline B
function overlapRatio(a, b, thresholdKm = 1.5) {
  const pts = samplePoints(a, 25);
  const near = pts.filter((p) => distToPolylineKm(p, b) <= thresholdKm).length;
  return near / pts.length;
}

module.exports = {
  haversineKm,
  distToPolylineKm,
  cumulativeKm,
  decimate,
  pointAtKm,
  nearestIndex,
  samplePoints,
  overlapRatio,
  KM_PER_DEG,
};