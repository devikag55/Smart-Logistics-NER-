import { useState } from 'react';
import MapView from './MapView.jsx';
import { usePlaces } from '../api.js';
import { toast } from '../toast.js';

/** value: {lat, lng, name}. Click the map, pick a town, type coordinates, or use device GPS. */
export default function LocationPicker({ value, onChange, height = 260 }) {
  const { places } = usePlaces();
  const [busy, setBusy] = useState(false);
  const has = value && Number.isFinite(value.lat) && Number.isFinite(value.lng);

  const gps = () => {
    if (!navigator.geolocation) return toast('GPS is not available on this device', 'error');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBusy(false);
        onChange({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), name: value?.name || '' });
      },
      () => {
        setBusy(false);
        toast('Could not read GPS - allow location access or tap the map', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="picker">
      <div className="row">
        <select
          value=""
          onChange={(e) => {
            const p = places.find((x) => x.name === e.target.value);
            if (p) onChange({ lat: p.lat, lng: p.lng, name: p.name });
          }}
        >
          <option value="">Jump to a town…</option>
          {places.map((p) => (
            <option key={p.name}>{p.name}</option>
          ))}
        </select>
        <button type="button" className="btn ghost" onClick={gps} disabled={busy}>
          {busy ? 'Locating…' : '📡 Use my GPS'}
        </button>
      </div>
      <MapView
        height={height}
        showRadius={false}
        pins={has ? [{ lat: value.lat, lng: value.lng, emoji: '📍', label: value.name }] : []}
        fit={has ? [[value.lat, value.lng]] : undefined}
        onMapClick={(ll) => onChange({ lat: +ll.lat.toFixed(5), lng: +ll.lng.toFixed(5), name: value?.name || '' })}
      />
      <div className="row">
        <input placeholder="Latitude" value={has ? value.lat : ''} onChange={(e) => onChange({ ...value, lat: parseFloat(e.target.value) })} />
        <input placeholder="Longitude" value={has ? value.lng : ''} onChange={(e) => onChange({ ...value, lng: parseFloat(e.target.value) })} />
        <input placeholder="Place / landmark name" value={value?.name || ''} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </div>
      <small className="muted">Tap the map to drop the pin.</small>
    </div>
  );
}