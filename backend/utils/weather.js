// Weather via Open-Meteo (free, no API key). Results are cached for 30 minutes.
// If the API is unreachable every function degrades gracefully (returns null) and the app keeps working.
const CACHE_MS = 30 * 60 * 1000;
const cache = new Map();

const keyOf = (p) => `${p.lat.toFixed(2)},${p.lng.toFixed(2)}`;

// IMD daily rainfall classes (mm / 24 h)
function rainLevel(mm) {
  if (mm >= 204.5) return { key: 'extreme', label: 'Extremely Heavy', rank: 4 };
  if (mm >= 115.6) return { key: 'very-heavy', label: 'Very Heavy', rank: 3 };
  if (mm >= 64.5) return { key: 'heavy', label: 'Heavy', rank: 2 };
  if (mm >= 15.6) return { key: 'moderate', label: 'Moderate', rank: 1 };
  return { key: 'light', label: 'Light / None', rank: 0 };
}

const sum = (arr) => arr.reduce((a, b) => a + (Number(b) || 0), 0);
const round1 = (n) => Math.round(n * 10) / 10;

function normalise(p, j) {
  const hourly = (j.hourly && j.hourly.precipitation) || [];
  const rain24h = round1(sum(hourly.slice(0, 24)));
  const rain72h = round1(sum(hourly.slice(0, 72)));
  const d = j.daily || {};
  const daily = (d.time || []).map((date, i) => ({
    date,
    rain: round1(d.precipitation_sum ? d.precipitation_sum[i] || 0 : 0),
    tmax: d.temperature_2m_max ? d.temperature_2m_max[i] : null,
    tmin: d.temperature_2m_min ? d.temperature_2m_min[i] : null,
  }));
  const c = j.current || {};
  return {
    lat: p.lat,
    lng: p.lng,
    temperature: c.temperature_2m ?? null,
    humidity: c.relative_humidity_2m ?? null,
    windSpeed: c.wind_speed_10m ?? null,
    windGusts: c.wind_gusts_10m ?? null,
    precipitationNow: c.precipitation ?? 0,
    rain24h,
    rain72h,
    daily,
    level: rainLevel(rain24h),
  };
}

async function fetchChunk(points) {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${points.map((p) => p.lat.toFixed(3)).join(',')}` +
    `&longitude=${points.map((p) => p.lng.toFixed(3)).join(',')}` +
    '&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_gusts_10m' +
    '&hourly=precipitation&forecast_hours=72' +
    '&daily=precipitation_sum,temperature_2m_max,temperature_2m_min&forecast_days=3' +
    '&timezone=Asia%2FKolkata';
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
  const json = await res.json();
  const arr = Array.isArray(json) ? json : [json];
  points.forEach((p, i) => {
    if (arr[i]) cache.set(keyOf(p), { at: Date.now(), data: normalise(p, arr[i]) });
  });
}

/** points: [{lat,lng}] -> array (same order) of weather objects or null */
async function getForPoints(points) {
  const missing = [];
  const seen = new Set();
  for (const p of points) {
    const k = keyOf(p);
    const hit = cache.get(k);
    if ((!hit || Date.now() - hit.at > CACHE_MS) && !seen.has(k)) {
      seen.add(k);
      missing.push(p);
    }
  }
  for (let i = 0; i < missing.length; i += 40) {
    try {
      await fetchChunk(missing.slice(i, i + 40));
    } catch (e) {
      console.warn('[weather] fetch failed:', e.message);
    }
  }
  return points.map((p) => {
    const hit = cache.get(keyOf(p));
    return hit ? { ...hit.data, lat: p.lat, lng: p.lng } : null;
  });
}

module.exports = { getForPoints, rainLevel };