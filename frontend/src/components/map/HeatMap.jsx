import { Rectangle, Tooltip } from 'react-leaflet';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/utils.js';
import MapView from './MapView.jsx';

/** Colour shows which way the gap goes, strength shows how big it is. */
export default function HeatMap({ data, center }) {
  const { t, i18n } = useTranslation();
  const n = (x) => formatNumber(x, i18n.resolvedLanguage);
  const max = Math.max(1, ...data.cells.map((c) => Math.abs(c.gap)));
  const half = data.cell / 2 - 0.001;
  return (
    <MapView center={center ? [center.lat, center.lng] : undefined} zoom={center ? 11 : 5} label={t('map.heat.title')}>
      {data.cells.map((c) => {
        const even = Math.abs(c.gap) < Math.max(5, (c.demand + c.supply) * 0.1);
        const color = even ? 'var(--c-even)' : c.gap > 0 ? 'var(--c-need)' : 'var(--c-spare)';
        return (
          <Rectangle key={`${c.lng}${c.lat}${c.gap}`} bounds={[[c.lat - half, c.lng - half], [c.lat + half, c.lng + half]]} pathOptions={{ color, weight: 2, fillColor: color, fillOpacity: even ? 0.4 : 0.3 + 0.45 * Math.sqrt(Math.abs(c.gap) / max) }}>
            <Tooltip sticky><strong>{t(`map.heat.${even ? 'balanced' : c.gap > 0 ? 'need' : 'surplus'}`)}</strong><br />{t('map.heat.demand')}: {n(c.demand)}<br />{t('map.heat.supply')}: {n(c.supply)}</Tooltip>
          </Rectangle>
        );
      })}
    </MapView>
  );
}
