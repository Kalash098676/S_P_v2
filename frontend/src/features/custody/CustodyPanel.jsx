import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PackageCheck, ScanLine, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card, Skeleton } from '@/components/ui/card.jsx';
import { Dialog } from '@/components/ui/dialog.jsx';
import { CodeInput, FormError, Switch } from '@/components/ui/form.jsx';
import { ErrorState } from '@/components/ui/states.jsx';
import { celebrate } from '@/components/motion/SuccessCheck.jsx';
import { PhotoUploader } from '@/features/donations/PhotoUploader.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { fieldText, toastError } from '@/lib/errors.js';
import { cn } from '@/lib/utils.js';
import { parseQr, QrScanner } from './QrScanner.jsx';

const position = () => new Promise((resolve) => {
  if (!navigator.geolocation) return resolve(undefined);
  return navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lng: coords.longitude, lat: coords.latitude }), () => resolve(undefined), { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 });
});

function Qr({ text }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  useEffect(() => { import('qrcode').then(({ default: q }) => ref.current && q.toCanvas(ref.current, text, { width: 176, margin: 2, color: { dark: '#14211a', light: '#ffffff' } })); }, [text]);
  return <canvas ref={ref} role="img" aria-label={t('custody.qrAlt')} className="size-44 rounded-control" />;
}

function ShowCode({ d }) {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['code', d.id, d.can.showCode], queryFn: () => api.get(`/donations/${d.id}/custody/code`), staleTime: Infinity, gcTime: 0 });
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  return (
    <Card className="flex flex-wrap items-center gap-6 border-primary/40">
      {q.data ? <Qr text={q.data.qr} /> : <Skeleton className="size-44" />}
      <div className="min-w-52 flex-1">
        <h2 className="font-semibold text-muted">{t(`custody.yourCode.${d.can.showCode}`)}</h2>
        {q.data ? <p className="tabular my-1 font-display text-5xl font-extrabold tracking-[.14em]">{q.data.code}</p> : <Skeleton className="my-2 h-12 w-48" />}
        <p className="max-w-sm text-sm text-muted">{t(`custody.showTo.${d.can.showCode}`)}</p>
      </div>
    </Card>
  );
}

function Handover({ d, step, onDone }) {
  const { t } = useTranslation();
  const [scan, setScan] = useState(false);
  const fridge = step === 'delivery' && d.drop?.fridge;
  const form = useForm({ code: '', photos: [], method: 'otp' }, async (v) => {
    const location = await position();
    const { donation } = await api.post(`/donations/${d.id}/custody/${step}`, { code: v.code || undefined, photo: v.photos[0], method: v.method, location });
    onDone(donation);
  });
  const read = (text) => {
    const code = parseQr(text, d.id, step);
    setScan(false);
    if (!code) { toast.error(t('custody.wrongQr')); return; }
    form.setValues((v) => ({ ...v, code, method: 'qr' }));
  };
  return (
    <Card className="border-primary/40">
      <form onSubmit={form.submit} noValidate className="grid gap-5">
        <div><h2 className="text-xl font-bold">{t(`custody.${step}`)}</h2><p className="mt-1 text-muted">{t(fridge ? 'custody.askFridge' : step === 'pickup' ? 'custody.askPickup' : 'custody.askDelivery')}</p></div>
        {!fridge && (
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
            <CodeInput label={t('auth.code')} name="code" value={form.values.code} error={fieldText(form.errors.code)} onChange={(c) => form.setValues((v) => ({ ...v, code: c, method: 'otp' }))} />
            <Button variant="secondary" size="lg" className="h-16" onClick={() => setScan(true)}><ScanLine />{t('custody.scan')}</Button>
          </div>
        )}
        <PhotoUploader label={t('custody.photo')} max={1} capture value={form.values.photos} onChange={(p) => form.set('photos', p)} error={fieldText(form.errors.photo)} />
        <FormError>{form.formError}</FormError>
        <Button type="submit" size="lg" loading={form.submitting}>{t(`custody.${step}`)}</Button>
      </form>
      <Dialog open={scan} onOpenChange={setScan} title={t('custody.scan')}>{scan && <QrScanner onRead={read} />}</Dialog>
    </Card>
  );
}

/** Shares the volunteer's position while this page is open, and only if asked to. */
function ShareLocation({ d }) {
  const { t } = useTranslation();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return undefined;
    let last = 0;
    const id = navigator.geolocation.watchPosition(({ coords }) => {
      if (Date.now() - last < 12_000) return;
      last = Date.now();
      api.post(`/tasks/${d.taskId}/location`, { lng: coords.longitude, lat: coords.latitude }).catch(() => {});
    }, () => { setOn(false); toast.error(t('app.location.denied')); }, { enableHighAccuracy: true });
    return () => navigator.geolocation.clearWatch(id);
  }, [on, d.taskId, t]);
  return <Card><Switch label={t('custody.share')} hint={t('custody.shareHint')} checked={on} onChange={setOn} /></Card>;
}

function Release({ d }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const m = useMutation({ mutationFn: () => api.post(`/tasks/${d.taskId}/release`), onSuccess: () => { setOpen(false); qc.invalidateQueries(); }, onError: toastError });
  return (
    <>
      <Button variant="ghost" className="justify-self-start text-danger" onClick={() => setOpen(true)}>{t('custody.release')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={t('custody.releaseTitle')} description={t('custody.releaseText')}>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>{t('donation.detail.keep')}</Button><Button variant="danger" loading={m.isPending} onClick={() => m.mutate()}>{t('custody.release')}</Button></div>
      </Dialog>
    </>
  );
}

function Rate({ d, to, person }) {
  const { t } = useTranslation();
  const [stars, setStars] = useState(d.rated.includes(person.id) ? -1 : 0);
  const send = async (n) => {
    setStars(n);
    try { await api.post(`/donations/${d.id}/ratings`, { to, stars: n }); toast.success(t('custody.thanks')); } catch (err) { setStars(0); toastError(err); }
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-medium">{person.name}</span>
      {stars === -1 ? <span className="text-sm text-muted">{t('custody.thanks')}</span> : (
        <div role="group" aria-label={t('custody.rate', { name: person.name })} className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" disabled={stars > 0} aria-label={t('custody.stars', { count: n })} aria-pressed={stars === n} onClick={() => send(n)} className="grid size-11 place-items-center transition-transform enabled:hover:scale-110 enabled:active:scale-90">
              <Star className={cn('size-6', n <= stars ? 'fill-accent text-accent' : 'text-muted')} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Whatever this person can do next on this rescue. */
export function CustodyPanel({ d, onChange }) {
  const { t } = useTranslation();
  const confirm = useMutation({
    mutationFn: () => api.post(`/donations/${d.id}/custody/complete`, {}),
    onSuccess: ({ donation }) => { onChange(donation); celebrate(); toast.success(t('custody.done', { count: d.servings })); },
    onError: toastError,
  });
  const after = (donation) => {
    onChange(donation);
    if (['delivered', 'completed'].includes(donation.status)) celebrate();
  };
  const others = d.can.rate ? ['donor', 'ngo', 'volunteer'].filter((r) => r !== d.relation && d[r]) : [];
  return (
    <>
      {d.can.showCode && <ShowCode d={d} />}
      {d.can.pickup && <Handover key="pickup" d={d} step="pickup" onDone={after} />}
      {d.can.deliver && <Handover key="delivery" d={d} step="delivery" onDone={after} />}
      {d.relation === 'volunteer' && d.can.track && <ShareLocation d={d} />}
      {d.can.release && <Release d={d} />}
      {d.can.complete && (
        <Card className="grid gap-4 border-primary/40"><p>{t('custody.completeText')}</p><Button size="lg" loading={confirm.isPending} onClick={() => confirm.mutate()}><PackageCheck />{t('custody.complete')}</Button></Card>
      )}
      {others.length > 0 && <Card className="grid gap-3"><h2 className="text-lg font-bold">{t('custody.rateTitle')}</h2>{others.map((r) => <Rate key={r} d={d} to={r} person={d[r]} />)}</Card>}
    </>
  );
}
