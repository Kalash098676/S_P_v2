import { useEffect } from 'react';
import { Polyline, useMap } from 'react-leaflet';
import MapView from '@/components/map/MapView.jsx';

function Fit({ points }) {
  const map = useMap();
  const key = points.map((p) => p.map((n) => n.toFixed(3)).join()).join('|');
  useEffect(() => {
    if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
    else if (points.length) map.setView(points[0], 14);
    // Refit only when the rounded positions change.
  }, [map, key]);
  return null;
}

export default function RescueMap({ pickup, drop, route = [], live, labels }) {
  const ll = (p) => [p.lat, p.lng];
  const last = route.at(-1);
  const has = (p) => p && Number.isFinite(p.lat);
  const markers = [
    { id: 'p', kind: 'donation', ...pickup, label: labels.pickup, popup: labels.pickup },
    ...(has(drop) ? [{ id: 'd', kind: drop.fridge ? 'fridge' : 'ngo', lat: drop.lat, lng: drop.lng, label: drop.name, popup: drop.name }] : []),
    ...(live && last ? [{ id: 'v', kind: 'volunteer', ...last, label: labels.volunteer, popup: labels.volunteer }] : []),
  ];
  return (
    <MapView markers={markers} center={ll(pickup)} zoom={14} label={labels.map}>
      {has(drop) && <Polyline positions={[ll(pickup), ll(drop)]} pathOptions={{ color: '#12703f', weight: 3, opacity: 0.45, dashArray: '2 9' }} />}
      {route.length > 1 && <Polyline positions={route.map(ll)} pathOptions={{ color: '#7a4fd0', weight: 5, className: 'route-live' }} />}
      <Fit points={markers.map(ll)} />
    </MapView>
  );
}
