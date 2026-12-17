import { Dialog as D } from 'radix-ui';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils.js';

export function Dialog({ open, onOpenChange, title, description, children, className }) {
  const { t } = useTranslation();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/45 transition-opacity duration-200 starting:opacity-0" />
        <D.Content
          {...(!description && { 'aria-describedby': undefined })}
          className={cn('fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[88dvh] max-w-lg overflow-y-auto rounded-card bg-surface p-6 shadow-float transition-[transform,opacity] duration-250 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 starting:translate-y-6 starting:opacity-0', className)}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div><D.Title className="text-xl font-bold">{title}</D.Title>{description && <D.Description className="mt-1 text-muted">{description}</D.Description>}</div>
            <D.Close className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-control hover:bg-raised" aria-label={t('common.close')}><X className="size-5" /></D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
