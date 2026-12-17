import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Reads QR codes with the browser's detector, or jsQR where there is none. */
export function QrScanner({ onRead }) {
  const { t } = useTranslation();
  const video = useRef(null);
  const cb = useRef(onRead);
  const [failed, setFailed] = useState(false);
  useEffect(() => { cb.current = onRead; }, [onRead]);
  useEffect(() => {
    let stream;
    let timer;
    let dead = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (dead) { stream.getTracks().forEach((x) => x.stop()); return; }
        const el = video.current;
        el.srcObject = stream;
        await el.play();
        const native = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
        const jsQR = native ? null : (await import('jsqr')).default;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const tick = async () => {
          if (dead) return;
          if (el.videoWidth) {
            let text;
            if (native) text = (await native.detect(el).catch(() => []))[0]?.rawValue;
            else {
              canvas.width = 480;
              canvas.height = Math.round((480 * el.videoHeight) / el.videoWidth);
              ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
              text = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data;
            }
            if (text && !dead) cb.current(text);
          }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch { if (!dead) setFailed(true); }
    })();
    return () => { dead = true; clearTimeout(timer); stream?.getTracks().forEach((x) => x.stop()); };
  }, []);
  if (failed) return <p role="alert" className="rounded-control bg-accent-soft p-3 text-sm text-accent-ink">{t('custody.noCamera')}</p>;
  return (
    <div className="grid gap-2">
      <video ref={video} muted playsInline className="aspect-square w-full rounded-card bg-black object-cover" />
      <p className="text-center text-sm text-muted">{t('custody.scanning')}</p>
    </div>
  );
}

/** "SHAREPLATE:<donation>:<step>:<code>" gives the code only if both match. */
export function parseQr(text, donationId, step) {
  const m = text.match(/^SHAREPLATE:([a-f\d]{24}):(pickup|delivery):(\d{6})$/i);
  return m && m[1] === donationId && m[2] === step ? m[3] : null;
}
