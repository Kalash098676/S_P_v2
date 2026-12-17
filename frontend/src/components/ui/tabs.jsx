import { Tabs as T } from 'radix-ui';
import { cn } from '@/lib/utils.js';

export function Tabs({ value, onChange, tabs, children, label }) {
  return (
    <T.Root value={value} onValueChange={onChange}>
      <T.List aria-label={label} className="no-scrollbar mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map(([v, text]) => (
          <T.Trigger key={v} value={v} className={cn('-mb-px min-h-11 border-b-2 border-transparent px-4 font-semibold whitespace-nowrap text-muted transition-colors hover:text-ink data-[state=active]:border-primary data-[state=active]:text-primary')}>{text}</T.Trigger>
        ))}
      </T.List>
      <T.Content value={value} tabIndex={-1} className="outline-none">{children}</T.Content>
    </T.Root>
  );
}
