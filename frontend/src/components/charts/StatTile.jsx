import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { NumberTicker, staggerItem } from '@/components/motion/index.jsx';
import { cn } from '@/lib/utils.js';
import { Trend } from './Trend.jsx';

export function StatTile({ label, value, digits, note, to, alert, icon: Icon, change }) {
  const cls = cn('lift block h-full rounded-card border border-line bg-surface p-4 shadow-card sm:p-5', alert && 'border-accent bg-accent-soft');
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="text-sm text-muted">{label}</span>
        {Icon && <span aria-hidden="true" className={cn('hidden size-9 shrink-0 place-items-center rounded-full bg-soft text-primary sm:grid', alert && 'bg-surface text-accent-ink')}><Icon className="size-4.5" /></span>}
      </span>
      <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 font-display text-2xl font-extrabold sm:text-3xl"><NumberTicker value={value} digits={digits} /><Trend value={change} className="font-sans" /></span>
      {note && <span className="mt-1 block text-sm text-muted">{note}</span>}
    </>
  );
  return <motion.li variants={staggerItem}>{to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>}</motion.li>;
}
