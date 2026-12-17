import { useId, useState } from 'react';
import { Camera, LoaderCircle, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';
import { photoUrl } from './DonationCard.jsx';

/** Shrinks large phone photos first, which matters on slow mobile data. */
export async function shrink(file, max = 1600) {
  if (!file.type.startsWith('image/') || file.size < 400_000) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => { canvas.toBlob(r, 'image/jpeg', 0.85); });
    return blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}
export async function uploadPhoto(file) {
  const body = new FormData();
  body.append('file', await shrink(file));
  return (await api.post('/uploads/image', body)).url;
}

export function PhotoUploader({ value, onChange, max = 5, label, hint, error, capture }) {
  const { t } = useTranslation();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    const files = [...e.target.files].slice(0, max - value.length);
    e.target.value = '';
    setBusy(true);
    try {
      let next = value;
      for (const f of files) { next = [...next, await uploadPhoto(f)]; onChange(next); }
    } catch (err) { toastError(err); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-1.5">
      <span id={`${id}-l`} className="text-sm font-semibold">{label}</span>
      <div className="flex flex-wrap gap-3">
        {value.map((url, i) => (
          <div key={url} className="relative size-26 overflow-hidden rounded-control border border-line">
            <img src={photoUrl(url, 240)} alt={t('donation.form.photoAlt', { n: i + 1 })} className="size-full object-cover" />
            <button type="button" aria-label={t('donation.form.removePhoto')} onClick={() => onChange(value.filter((u) => u !== url))} className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-black/65 text-white"><X className="size-4" /></button>
          </div>
        ))}
        {value.length < max && (
          <label className="grid size-26 cursor-pointer place-content-center justify-items-center gap-1 rounded-control border-2 border-dashed border-line text-center text-sm font-medium text-muted transition-colors focus-within:outline-3 focus-within:outline-accent hover:border-primary hover:text-primary">
            {busy ? <LoaderCircle className="size-6 animate-spin" /> : <Camera className="size-6" />}
            {t(busy ? 'common.loading' : 'donation.form.addPhoto')}
            <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" multiple={max > 1} {...(capture && { capture: 'environment' })} disabled={busy} onChange={add} aria-describedby={hint ? `${id}-h` : undefined} className="sr-only" />
          </label>
        )}
      </div>
      {hint && <p id={`${id}-h`} className="text-sm text-muted">{hint}</p>}
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
