import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, CircleMarker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { ACCESS_COLOR, NER_CENTER, SEV_COLOR, STATUS_CLASS, TYPE_EMOJI, fmtMin } from '../constants';

const iconCache = new Map();
function divIcon(key, html, size = 30) {
  if (!iconCache.has(key)) {
    iconCache.set(key, L.divIcon({ className: 'mk-wrap', html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }));
  }
  return iconCache.get(key);
}
const vehicleIcon = (status, selected) =>
  divIcon(`v-${status}-${selected}`, `<div class="mk veh ${STATUS_CLASS[status] || 'avail'} ${selected ? 'sel' : ''}">🚚</div>`);
const incidentIcon = (type, sev) =>
  divIcon(`i-${type}-${sev}`, `<div class="mk inc" style="border-color:${SEV_COLOR[sev]}">${TYPE_EMOJI[type] || '⚠️'}</div>`, 28);
const pinIcon = (emoji, key) => divIcon(`p-${key}`, `<div class="mk pin">${emoji}</div>`, 30);

function Fit({ points }) {
  const map = useMap();
  const key = points ? points.map((p) => p.join(',')).join('|') : '';
  useEffect(() => {
    if (points && points.length > 1) map.fitBounds(points, { padding: [36, 36], maxZoom: 11 });
    else if (points && points.length === 1) map.setView(points[0], 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

function Clicks({ onClick }) {
  useMapEvents({ click: (e) => onClick && onClick(e.latlng) });
  return null;
}

/**
 * Shared Leaflet + OpenStreetMap map.
 * vehicles, incidents, routes:[{key,coords,color,weight,dashArray,opacity}], pins:[{lat,lng,emoji,label}],
 * districts:[{lat,lng,status,name}], fit:[[lat,lng]...], onVehicleClick, selectedId, onMapClick
 */
export default function MapView({
  vehicles = [],
  incidents = [],
  routes = [],
  pins = [],
  districts = [],
  fit,
  selectedId,
  onVehicleClick,
  onMapClick,
  height = 420,
  showRadius = true,
}) {
  return (
    <MapContainer center={NER_CENTER} zoom={7} style={{ height, width: '100%' }} scrollWheelZoom className="map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {fit && <Fit points={fit} />}
      {onMapClick && <Clicks onClick={onMapClick} />}

      {districts.map((d) => (
        <CircleMarker
          key={d.name}
          center={[d.lat, d.lng]}
          radius={9}
          pathOptions={{ color: '#fff', weight: 1.5, fillColor: ACCESS_COLOR[d.status], fillOpacity: 0.9 }}
        >
          <Popup>
            <b>{d.name}</b>
            <br />
            {d.status}
            {d.reasons?.length ? <div>{d.reasons.join(' · ')}</div> : null}
          </Popup>
        </CircleMarker>
      ))}

      {routes.map((r) => (
        <Polyline
          key={r.key}
          positions={r.coords}
          pathOptions={{ color: r.color, weight: r.weight || 5, opacity: r.opacity ?? 0.85, dashArray: r.dashArray }}
        />
      ))}

      {showRadius &&
        incidents.map((i) => (
          <Circle
            key={`c-${i._id}`}
            center={[i.location.lat, i.location.lng]}
            radius={Math.min(i.radiusKm || 2, 8) * 1000}
            pathOptions={{ color: SEV_COLOR[i.severity], weight: 1, fillOpacity: 0.08 }}
          />
        ))}

      {incidents.map((i) => (
        <Marker key={i._id} position={[i.location.lat, i.location.lng]} icon={incidentIcon(i.type, i.severity)}>
          <Popup>
            <b>
              {TYPE_EMOJI[i.type]} {i.title}
            </b>
            <br />
            Severity: {i.severity}
            {i.blocksRoad ? ' · 🚫 road blocked' : ''}
            <br />
            {i.location.name}
            {i.description ? <div style={{ marginTop: 4 }}>{i.description}</div> : null}
          </Popup>
        </Marker>
      ))}

      {vehicles.map((v) => (
        <Marker
          key={v._id}
          position={[v.currentLocation.lat, v.currentLocation.lng]}
          icon={vehicleIcon(v.status, v._id === selectedId)}
          zIndexOffset={v._id === selectedId ? 1000 : 500}
          eventHandlers={{ click: () => onVehicleClick && onVehicleClick(v) }}
        >
          <Popup>
            <b>{v.vehicleNumber}</b> · {v.type}
            <br />
            Driver: {v.driverName}
            <br />
            Status: {v.status}
            <br />
            {v.destination ? (
              <>
                {v.currentLocation.name} → <b>{v.destination.name}</b>
                <br />
                Progress {v.progress}% · ETA {fmtMin(v.etaMin)}
              </>
            ) : (
              <>At {v.currentLocation.name}</>
            )}
          </Popup>
        </Marker>
      ))}

      {pins.map((p, idx) => (
        <Marker key={`pin-${idx}`} position={[p.lat, p.lng]} icon={pinIcon(p.emoji || '📍', p.emoji || 'pin')}>
          {p.label && <Popup>{p.label}</Popup>}
        </Marker>
      ))}
    </MapContainer>
  );
}