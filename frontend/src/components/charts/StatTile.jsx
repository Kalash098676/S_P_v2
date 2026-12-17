import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { NumberTicker, staggerItem } from '@/components/motion/index.jsx';
import { cn } from '@/lib/utils.js';

export function StatTile({ label, value, digits, note, to, alert }) {
  const cls = cn('block h-full rounded-card border border-line bg-surface p-5 shadow-card', to && 'transition-transform duration-200 hover:-translate-y-0.5', alert && 'border-accent bg-accent-soft');
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1.5 font-display text-3xl font-extrabold"><NumberTicker value={value} digits={digits} /></p>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </>
  );
  return <motion.li variants={staggerItem}>{to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>}</motion.li>;
}
