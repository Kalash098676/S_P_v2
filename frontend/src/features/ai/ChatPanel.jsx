import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SendHorizontal, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { Sheet } from '@/components/ui/sheet.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { api } from '@/lib/api.js';
import { errorText, toastError } from '@/lib/errors.js';
import { cn } from '@/lib/utils.js';

const KEY = ['chat'];

export default function ChatPanel({ open, onOpenChange }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const end = useRef(null);
  const [text, setText] = useState('');
  const q = useQuery({ queryKey: KEY, queryFn: () => api.get('/ai/chat/history').then((r) => r.messages), staleTime: Infinity });
  const add = (m) => qc.setQueryData(KEY, (list = []) => [...list, { id: crypto.randomUUID(), ...m }]);
  const send = useMutation({
    mutationFn: (message) => api.post('/ai/chat', { message, language: i18n.resolvedLanguage }),
    onMutate: (message) => { add({ role: 'user', text: message }); setText(''); },
    onSuccess: ({ reply, source }) => add({ role: 'assistant', text: reply, source }),
    onError: (e) => add({ role: 'assistant', text: errorText(e) }),
  });
  const clear = useMutation({ mutationFn: () => api.delete('/ai/chat/history'), onSuccess: () => qc.setQueryData(KEY, []), onError: toastError });
  const list = q.data ?? [];
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [list.length, send.isPending, open]);
  const submit = (e) => { e.preventDefault(); if (text.trim() && !send.isPending) send.mutate(text.trim()); };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('ai.chat.title')} className="w-[min(27rem,100vw)]">
      <div className="-mx-2 flex-1 overflow-y-auto px-2" role="log" aria-live="polite" tabIndex={0} aria-label={t('ai.chat.title')}>
        {q.isPending ? <Skeleton className="h-24" /> : !list.length && (
          <div className="grid gap-3"><p className="text-muted">{t('ai.chat.hello')}</p>
            {Object.values(t(`ai.chat.ask.${user.role}`, { returnObjects: true })).map((s) => <Button key={s} variant="outline" className="h-auto min-h-11 justify-start py-2 text-left whitespace-normal" onClick={() => send.mutate(s)}>{s}</Button>)}
          </div>
        )}
        <ul className="grid gap-3">
          {list.map((m) => (
            <motion.li key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('max-w-[88%] rounded-card px-4 py-2.5 whitespace-pre-wrap', m.role === 'user' ? 'justify-self-end bg-primary text-on-primary' : 'justify-self-start bg-raised')}>
              {m.text}{m.source === 'fallback' && <span className="mt-1.5 block text-xs text-muted">{t('ai.chat.saved')}</span>}
            </motion.li>
          ))}
          {send.isPending && <li className="flex gap-1.5 justify-self-start rounded-card bg-raised px-4 py-4" aria-label={t('ai.chat.typing')}>{[0, 1, 2].map((n) => <span key={n} aria-hidden="true" className="size-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${n * 0.12}s` }} />)}</li>}
        </ul>
        <div ref={end} />
      </div>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input aria-label={t('ai.chat.ph')} placeholder={t('ai.chat.ph')} value={text} maxLength={800} onChange={(e) => setText(e.target.value)} className="h-12 min-w-0 flex-1 rounded-control border border-line bg-bg px-3.5 placeholder:text-muted" />
        <Button type="submit" size="icon" className="size-12" aria-label={t('ai.chat.send')} disabled={!text.trim() || send.isPending}><SendHorizontal /></Button>
      </form>
      <div className="mt-2 flex items-center justify-between gap-2"><p className="text-xs text-muted">{t('ai.chat.note')}</p>{list.length > 0 && <Button variant="ghost" size="icon" aria-label={t('ai.chat.clear')} loading={clear.isPending} onClick={() => clear.mutate()}><Trash2 /></Button>}</div>
    </Sheet>
  );
}
