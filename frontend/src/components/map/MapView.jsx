import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';
import { useReducedMotion } from 'framer-motion';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { cn } from '@/lib/utils.js';

const COLORS = { donation: '#f5a623', urgent: '#e0482c', ngo: '#12703f', fridge: '#2374b8', volunteer: '#7a4fd0', pin: '#12703f' };
const icons = new Map();
export function markerIcon(kind) {
  if (!icons.has(kind)) {
    const c = COLORS[kind] ?? COLORS.donation;
    icons.set(kind, L.divIcon({
      className: `sp-marker ${kind === 'urgent' ? 'urgent' : ''}`,
      html: `<b style="background:${c};color:${c}"></b>`,
      iconSize: [28, 28],
    }));
  }
  return icons.get(kind);
}

export const INDIA_CENTER = [22.6, 79];

/** Moves the map to goal, or back to the whole country when it has no place. */
function FlyTo({ goal }) {
  const map = useMap();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!goal) return;
    const [at, zoom] = goal.lat ? [[goal.lat, goal.lng], 12] : [INDIA_CENTER, 5];
    map.flyTo(at, zoom, { animate: !reduce, duration: 1.2 });
  }, [map, goal, reduce]);
  return null;
}

/** markers: [{ id, kind, lat, lng, label, popup }] */
export default function MapView({ markers = [], center = INDIA_CENTER, zoom = 5, className, scrollWheel = false, children, label, goal }) {
  return (
    <MapContainer center={center} zoom={zoom} scrollWheelZoom={scrollWheel} className={cn('h-full w-full rounded-card', className)} aria-label={label}>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      {markers.map((m) => (
        <Marker key={`${m.kind}-${m.id}`} position={[m.lat, m.lng]} icon={markerIcon(m.kind)} title={m.label} alt={m.label}>
          {m.popup && <Popup>{m.popup}</Popup>}
        </Marker>
      ))}
      <FlyTo goal={goal} />
      {children}
    </MapContainer>
  );
}
