import { cva } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils.js';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap select-none transition-[translate,scale,background-color,filter,opacity,box-shadow] duration-150 motion-safe:hover:-translate-y-px active:translate-y-0 active:scale-[.97] disabled:pointer-events-none disabled:opacity-55 aria-busy:pointer-events-none [&_svg]:size-[1.15em] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-on-primary shadow-card hover:shadow-float hover:brightness-110',
        accent: 'bg-accent text-[#14211a] shadow-card hover:shadow-float hover:brightness-105',
        secondary: 'bg-soft text-primary hover:brightness-97 dark:hover:brightness-125',
        outline: 'border border-line bg-surface text-ink hover:bg-raised',
        ghost: 'text-ink hover:bg-raised',
        danger: 'bg-danger-soft text-danger hover:brightness-97 dark:hover:brightness-125',
      },
      size: { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-[.95rem]', lg: 'h-13 px-7 text-base', icon: 'size-11' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export function Button({ className, variant, size, asChild, loading, children, type, ...props }) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      aria-busy={loading || undefined}
      {...(!asChild && { type: type ?? 'button', disabled: loading || props.disabled })}
      {...props}
    >
      {children}
    </Comp>
  );
}
