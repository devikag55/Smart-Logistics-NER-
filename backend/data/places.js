// Key towns / hubs used in dropdowns (source, destination, vehicle location).
const P = (name, state, lat, lng) => ({ name, state, lat, lng });

const PLACES = [
  P('Guwahati', 'Assam', 26.1445, 91.7362),
  P('Dibrugarh', 'Assam', 27.4728, 94.912),
  P('Silchar', 'Assam', 24.8333, 92.7789),
  P('Jorhat', 'Assam', 26.7509, 94.2037),
  P('Tezpur', 'Assam', 26.6528, 92.7926),
  P('Tinsukia', 'Assam', 27.49, 95.36),
  P('Nagaon', 'Assam', 26.35, 92.6833),
  P('Dhubri', 'Assam', 26.02, 89.98),
  P('Goalpara', 'Assam', 26.17, 90.62),
  P('Diphu', 'Assam', 25.84, 93.43),
  P('Haflong', 'Assam', 25.1667, 93.0167),
  P('Shillong', 'Meghalaya', 25.5788, 91.8933),
  P('Tura', 'Meghalaya', 25.515, 90.218),
  P('Jowai', 'Meghalaya', 25.45, 92.2),
  P('Cherrapunji', 'Meghalaya', 25.3, 91.7),
  P('Nongpoh', 'Meghalaya', 25.9, 91.88),
  P('Itanagar', 'Arunachal Pradesh', 27.0844, 93.6053),
  P('Tawang', 'Arunachal Pradesh', 27.586, 91.8594),
  P('Pasighat', 'Arunachal Pradesh', 28.066, 95.326),
  P('Ziro', 'Arunachal Pradesh', 27.545, 93.83),
  P('Bomdila', 'Arunachal Pradesh', 27.264, 92.415),
  P('Kohima', 'Nagaland', 25.6747, 94.1086),
  P('Dimapur', 'Nagaland', 25.906, 93.727),
  P('Mokokchung', 'Nagaland', 26.32, 94.52),
  P('Tuensang', 'Nagaland', 26.27, 94.82),
  P('Imphal', 'Manipur', 24.817, 93.9368),
  P('Churachandpur', 'Manipur', 24.3333, 93.6833),
  P('Ukhrul', 'Manipur', 25.1, 94.36),
  P('Mao', 'Manipur', 25.52, 94.13),
  P('Aizawl', 'Mizoram', 23.7271, 92.7176),
  P('Lunglei', 'Mizoram', 22.89, 92.73),
  P('Champhai', 'Mizoram', 23.46, 93.33),
  P('Kolasib', 'Mizoram', 24.23, 92.68),
  P('Agartala', 'Tripura', 23.8315, 91.2868),
  P('Udaipur (Tripura)', 'Tripura', 23.53, 91.48),
  P('Dharmanagar', 'Tripura', 24.37, 92.17),
  P('Gangtok', 'Sikkim', 27.3389, 88.6065),
  P('Namchi', 'Sikkim', 27.167, 88.35),
  P('Gyalshing', 'Sikkim', 27.29, 88.26),
  P('Mangan', 'Sikkim', 27.51, 88.53),
  P('Siliguri (Gateway)', 'West Bengal', 26.7271, 88.3953),
];

const byName = new Map(PLACES.map((p) => [p.name.toLowerCase(), p]));

/**
 * Accepts: a place name ("Shillong"), "lat,lng", or {name?, lat, lng}.
 * Returns {name, lat, lng} or null.
 */
function resolvePlace(input) {
  if (!input) return null;
  if (typeof input === 'object') {
    const lat = Number(input.lat);
    const lng = Number(input.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { name: input.name || `${lat.toFixed(3)}, ${lng.toFixed(3)}`, lat, lng };
    }
    return input.name ? resolvePlace(input.name) : null;
  }
  const s = String(input).trim();
  const m = s.match(/^(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)$/);
  if (m) {
    const lat = parseFloat(m[1]);
    const lng = parseFloat(m[3]);
    return { name: `${lat.toFixed(3)}, ${lng.toFixed(3)}`, lat, lng };
  }
  const p = byName.get(s.toLowerCase());
  return p ? { name: p.name, lat: p.lat, lng: p.lng } : null;
}

module.exports = { PLACES, resolvePlace };