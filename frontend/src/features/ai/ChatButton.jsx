import { lazy, Suspense, useState } from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const ChatPanel = lazy(() => import('./ChatPanel.jsx'));

export function ChatButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  return (
    <>
      <button type="button" onClick={() => { setUsed(true); setOpen(true); }} aria-label={t('ai.chat.open')} title={t('ai.chat.open')} className="fixed right-4 bottom-20 z-30 grid size-14 place-items-center rounded-full bg-ink text-bg shadow-float transition-transform hover:scale-105 active:scale-95 lg:right-7 lg:bottom-7"><MessageCircleQuestion className="size-6" /></button>
      {used && <Suspense fallback={null}><ChatPanel open={open} onOpenChange={setOpen} /></Suspense>}
    </>
  );
}
