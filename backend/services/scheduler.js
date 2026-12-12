// Background jobs: watch the weather and raise multilingual heavy-rain alerts.
const { DISTRICTS } = require('../data/districts');
const { getForPoints } = require('../utils/weather');
const { notify } = require('./notify');

async function checkRainfall() {
  try {
    const wx = await getForPoints(DISTRICTS.map((d) => ({ lat: d.lat, lng: d.lng })));
    const hot = DISTRICTS.map((d, i) => ({ d, w: wx[i] }))
      .filter((x) => x.w && x.w.level.rank >= 2) // IMD "Heavy" or worse
      .sort((a, b) => b.w.rain24h - a.w.rain24h)
      .slice(0, 5); // avoid flooding the notification centre
    const day = new Date().toISOString().slice(0, 10);
    for (const { d, w } of hot) {
      await notify({
        kind: 'weather',
        severity: w.level.rank >= 3 ? 'critical' : 'warning',
        key: 'heavy_rain',
        vars: { level: w.level.label, mm: Math.round(w.rain24h), place: d.name },
        dedupeKey: `rain-${d.name}-${day}`,
      });
    }
  } catch (e) {
    console.warn('[scheduler] rainfall check failed:', e.message);
  }
}

function start() {
  setTimeout(checkRainfall, 15000);
  setInterval(checkRainfall, 30 * 60 * 1000);
}

module.exports = { start, checkRainfall };