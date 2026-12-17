import { useState } from 'react';
import { Tooltip } from 'radix-ui';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils.js';

/** A small "i" that explains something on hover, focus or tap. */
export function InfoTip({ label, children, className }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root open={open} onOpenChange={setOpen}>
        {/* The default closes on click, which would leave touch screens with nothing. */}
        <Tooltip.Trigger
          type="button" aria-label={label} onPointerDown={(e) => e.preventDefault()} onClick={(e) => { e.preventDefault(); setOpen(true); }}
          className={cn('relative grid size-6 shrink-0 place-items-center rounded-full text-muted transition-colors after:absolute after:-inset-2.5 hover:text-ink', className)}
        >
          <Info aria-hidden="true" className="size-4" />
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content sideOffset={6} collisionPadding={12} className="z-50 max-w-64 rounded-control border border-line bg-surface px-3 py-2 text-sm text-ink shadow-float transition-opacity duration-150 starting:opacity-0">{children}</Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
