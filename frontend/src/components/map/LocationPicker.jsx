import { lazy, Suspense, useState } from 'react';
import { LocateFixed, MapPinCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { Input } from '@/components/ui/form.jsx';

const PickerMap = lazy(() => import('./PickerMap.jsx'));
const round = (n) => Number(n.toFixed(6));

/** value: { lng, lat } or null. Works with GPS, tap, or typed coordinates. */
export function LocationPicker({ value, onChange, error }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const locate = () => {
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setBusy(false); setDenied(false); onChange({ lng: round(coords.longitude), lat: round(coords.latitude) }); },
      () => { setBusy(false); setDenied(true); },
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  };
  const type = (key) => (e) => {
    const n = Number(e.target.value);
    if (e.target.value !== '' && Number.isFinite(n)) onChange({ lng: value?.lng ?? 77.209, lat: value?.lat ?? 28.614, [key]: n });
  };
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {'geolocation' in navigator && <Button variant="secondary" onClick={locate} loading={busy}><LocateFixed />{t('app.location.use')}</Button>}
        {value && <span className="flex items-center gap-1.5 text-sm font-semibold text-primary"><MapPinCheck className="size-4" />{t('app.location.set')}</span>}
      </div>
      <p className="text-sm text-muted">{t(denied ? 'app.location.denied' : 'app.location.tap')}</p>
      <div className="h-64 overflow-hidden rounded-card border border-line">
        <Suspense fallback={<Skeleton className="size-full" />}>
          <PickerMap value={value} onChange={(p) => onChange({ lng: round(p.lng), lat: round(p.lat) })} label={t('app.location.map')} />
        </Suspense>
      </div>
      <details className="text-sm">
        <summary className="py-1 font-medium text-muted">{t('app.location.manual')}</summary>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Input label={t('app.location.lat')} type="number" step="any" key={`a${value?.lat}`} defaultValue={value?.lat ?? ''} onBlur={type('lat')} />
          <Input label={t('app.location.lng')} type="number" step="any" key={`b${value?.lng}`} defaultValue={value?.lng ?? ''} onBlur={type('lng')} />
        </div>
      </details>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
