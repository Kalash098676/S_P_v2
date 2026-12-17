import { useId } from 'react';
import { Tabs as T } from 'radix-ui';
import { motion } from 'framer-motion';

/** Tabs with a line that slides to the chosen one. */
export function Tabs({ value, onChange, tabs, children, label }) {
  const line = useId();
  return (
    <T.Root value={value} onValueChange={onChange}>
      <T.List aria-label={label} className="no-scrollbar mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map(([v, text]) => (
          <T.Trigger key={v} value={v} className="relative min-h-11 px-4 font-semibold whitespace-nowrap text-muted transition-colors hover:text-ink data-[state=active]:text-primary">
            {text}
            {v === value && <motion.span layoutId={line} aria-hidden="true" className="absolute inset-x-2 bottom-0 h-0.75 rounded-t-full bg-primary" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
          </T.Trigger>
        ))}
      </T.List>
      <T.Content value={value} tabIndex={-1} className="outline-none">{children}</T.Content>
    </T.Root>
  );
}
