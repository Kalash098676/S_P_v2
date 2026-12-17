import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, LoaderCircle, Mic, Sparkles, Square } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Input } from '@/components/ui/form.jsx';
import { shrink, uploadPhoto } from '@/features/donations/PhotoUploader.jsx';
import { api } from '@/lib/api.js';
import { errorText } from '@/lib/errors.js';
import { toWav } from '@/lib/wav.js';

const MAX_SECONDS = 40;
const tile = 'relative flex min-h-24 cursor-pointer items-center gap-4 rounded-card border border-line bg-surface p-4 text-left shadow-card transition-transform duration-200 hover:-translate-y-0.5 active:scale-[.98] focus-within:outline-3 focus-within:outline-accent disabled:opacity-60';
const Round = ({ children }) => <span className="grid size-13 shrink-0 place-items-center rounded-full bg-accent text-[#14211a] [&_svg]:size-6">{children}</span>;

/** Photo or speech to a filled form. onFill(estimate), onPhoto(url). */
export function QuickFill({ onFill, onPhoto, canAddPhoto }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(null); // photo | voice | text
  const [seconds, setSeconds] = useState(null);
  const [note, setNote] = useState(null); // { ok, text, heard }
  const [typed, setTyped] = useState('');
  const rec = useRef(null);
  useEffect(() => () => rec.current?.cancel(), []);

  const result = (r, offKey) => {
    if (!r.available) return setNote({ ok: false, text: t(r.reason === 'not_food' ? 'ai.notFood' : offKey) });
    onFill(r.estimate);
    const unsure = r.estimate.confidence !== undefined && r.estimate.confidence < 0.5;
    return setNote({ ok: true, text: `${t('ai.filled')}${unsure ? ` ${t('ai.unsure')}` : ''}`, heard: r.transcript });
  };
  const run = async (kind, work) => {
    setBusy(kind);
    setNote(null);
    try { await work(); } catch (e) { setNote({ ok: false, text: errorText(e) }); } finally { setBusy(null); }
  };
  const form = (key, value) => { const f = new FormData(); f.append(key, value); return f; };

  const photo = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    run('photo', async () => {
      const [ai, up] = await Promise.allSettled([
        shrink(file, 1024).then((f) => api.post('/ai/analyze-photo', form('file', f))),
        canAddPhoto ? uploadPhoto(file) : null,
      ]);
      if (up.status === 'fulfilled' && up.value && ai.value?.reason !== 'not_food') onPhoto(up.value);
      if (ai.status === 'rejected') throw ai.reason;
      result(ai.value, 'ai.offPhoto');
    });
  };

  const record = async () => {
    setNote(null);
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { setNote({ ok: false, text: t('ai.noMic') }); return; }
    const chunks = [];
    const r = new MediaRecorder(stream);
    let dropped = false;
    const started = Date.now();
    const tick = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) rec.current?.stop();
    }, 250);
    const end = () => { clearInterval(tick); stream.getTracks().forEach((x) => x.stop()); rec.current = null; };
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      if (dropped) return;
      setSeconds(null);
      run('voice', async () => {
        const wav = await toWav(new Blob(chunks, { type: r.mimeType }));
        result(await api.post('/ai/parse-voice', form('file', wav)), 'ai.offVoice');
      });
    };
    rec.current = { stop: () => { end(); r.stop(); }, cancel: () => { dropped = true; end(); if (r.state !== 'inactive') r.stop(); } };
    setSeconds(0);
    r.start();
  };
  const sendText = () => typed.trim() && run('text', async () => result(await api.post('/ai/parse-voice', { text: typed }), 'ai.offVoice'));
  const listening = seconds !== null;

  return (
    <section aria-labelledby="quick" className="grid gap-4 rounded-card bg-soft p-5 sm:p-6">
      <div><h2 id="quick" className="flex items-center gap-2 text-xl font-bold"><Sparkles className="size-5 text-accent-ink" />{t('ai.quick')}</h2><p className="mt-1 text-sm text-muted">{t('ai.quickText')}</p></div>
      {listening ? (
        <button type="button" onClick={() => rec.current?.stop()} className={tile}>
          <span className="relative grid size-13 shrink-0 place-items-center rounded-full bg-danger text-white dark:text-[#14211a]"><span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-danger opacity-35" /><Square className="relative size-5 fill-current" /></span>
          <span><span className="tabular block font-bold" role="timer">{t('ai.listening', { s: seconds })}</span><span className="text-sm text-muted">{t('ai.stop')}</span></span>
        </button>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={tile}>
            <Round>{busy === 'photo' ? <LoaderCircle className="animate-spin" /> : <Camera />}</Round>
            <span><span className="block font-bold">{t(busy === 'photo' ? 'ai.working' : 'ai.snap')}</span><span className="text-sm text-muted">{t('ai.snapText')}</span></span>
            <input type="file" name="snap" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" disabled={Boolean(busy)} onChange={photo} />
          </label>
          {typeof MediaRecorder !== 'undefined' && navigator.mediaDevices && (
            <button type="button" className={tile} disabled={Boolean(busy)} onClick={record}>
              <Round>{busy === 'voice' ? <LoaderCircle className="animate-spin" /> : <Mic />}</Round>
              <span><span className="block font-bold">{t(busy === 'voice' ? 'ai.working' : 'ai.speak')}</span><span className="text-sm text-muted">{t('ai.speakText')}</span></span>
            </button>
          )}
        </div>
      )}
      <div className="flex items-end gap-2">
        <Input label={t('ai.type')} placeholder={t('ai.typePh')} value={typed} maxLength={500} className="flex-1" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); sendText(); } }} />
        <Button className="h-12" loading={busy === 'text'} disabled={!typed.trim() || Boolean(busy)} onClick={sendText}>{t('ai.fill')}</Button>
      </div>
      <div aria-live="polite">
        <AnimatePresence>
          {note && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`rounded-control p-3 text-sm font-medium ${note.ok ? 'bg-surface text-ink' : 'bg-accent-soft text-accent-ink'}`}>
              {note.text}{note.heard && <span className="mt-1 block font-normal text-muted">{t('ai.heard', { text: note.heard })}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <p className="text-xs text-muted">{t('ai.privacy')}</p>
    </section>
  );
}
