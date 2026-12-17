import { Dialog } from 'radix-ui';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils.js';

/** Side panel on every screen size. */
export function Sheet({ open, onOpenChange, title, children, className }) {
  const { t } = useTranslation();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 transition-opacity duration-200 starting:opacity-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn('fixed top-(--demo-h,0px) right-0 bottom-0 z-50 flex w-[min(24rem,92vw)] flex-col bg-surface p-5 shadow-float transition-transform duration-300 starting:translate-x-full', className)}
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
            <Dialog.Close className="grid size-11 place-items-center rounded-control hover:bg-raised" aria-label={t('common.close')}><X className="size-5" /></Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
