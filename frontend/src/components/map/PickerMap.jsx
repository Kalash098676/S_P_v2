import { useEffect } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import MapView, { INDIA_CENTER } from './MapView.jsx';

function Clicks({ value, onChange }) {
  const map = useMap();
  useMapEvents({ click: (e) => onChange(e.latlng) });
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 14));
  }, [map, value]);
  return null;
}

export default function PickerMap({ value, onChange, label }) {
  const markers = value ? [{ id: 'pin', kind: 'pin', ...value, label }] : [];
  return (
    <MapView markers={markers} center={value ? [value.lat, value.lng] : INDIA_CENTER} zoom={value ? 14 : 4} label={label}>
      <Clicks value={value} onChange={onChange} />
    </MapView>
  );
}
