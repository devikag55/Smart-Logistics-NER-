export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'as', label: 'অসমীয়া' },
  { code: 'bn', label: 'বাংলা' },
];
export const tr = (map, lang) => (map && (map[lang] || map.en)) || '';

export const INCIDENT_TYPES = ['Landslide', 'Flood', 'Road Blockage', 'Heavy Rainfall', 'Damaged Bridge', 'Infrastructure Problem'];
export const TYPE_EMOJI = {
  Landslide: '⛰️',
  Flood: '🌊',
  'Road Blockage': '🚧',
  'Heavy Rainfall': '🌧️',
  'Damaged Bridge': '🌉',
  'Infrastructure Problem': '🛠️',
};
export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const SEV_COLOR = { Low: '#2f9e44', Medium: '#e8a317', High: '#e8590c', Critical: '#c92a2a' };
export const RISK_COLOR = { Low: '#2f9e44', Moderate: '#e8a317', High: '#e8590c', Severe: '#c92a2a' };
export const VEHICLE_STATUSES = ['Available', 'Scheduled', 'In Transit', 'Delayed', 'Maintenance'];
export const VEHICLE_TYPES = ['Truck', 'Mini Truck', 'Van', 'Tanker', 'Ambulance', 'Pickup', 'Trailer'];
export const STATUS_CLASS = {
  Available: 'avail',
  Scheduled: 'sched',
  'In Transit': 'transit',
  Delayed: 'delayed',
  Maintenance: 'maint',
};
export const ACCESS_COLOR = { Accessible: '#2f9e44', 'Partially Accessible': '#e8a317', Disrupted: '#c92a2a' };
export const NER_CENTER = [26.2, 92.8];

export const fmtMin = (m) => {
  if (m === null || m === undefined) return '—';
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return h ? `${h} h ${r} min` : `${r} min`;
};
export const fmtDate = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
export const timeAgo = (d) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(d)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};
export const haversineKm = (a, b) => {
  const r = (x) => (x * Math.PI) / 180;
  const s = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
};