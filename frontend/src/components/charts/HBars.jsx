import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ease } from '@/components/motion/index.jsx';
import { formatNumber } from '@/lib/utils.js';

/** Horizontal bars with the value written beside each one, so no axis or tooltip is needed. eager: do not wait for scrolling. */
export function HBars({ rows, eager }) {
  const { i18n } = useTranslation();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <motion.dl className="grid gap-3" initial="hidden" animate={eager && 'show'} whileInView="show" viewport={{ once: true }}>
      {rows.map((r, i) => (
        <div key={r.label} className="grid grid-cols-[6.5rem_1fr_auto] sm:grid-cols-[9rem_1fr_auto] items-center gap-3 text-sm">
          <dt className="truncate" title={r.label}>{r.label}</dt>
          <dd className="contents">
            <span aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-raised"><motion.span className="block h-full origin-left rounded-full bg-primary" style={{ width: `${(r.value / max) * 100}%`, minWidth: 6 }} variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 0.7, delay: i * 0.05, ease } } }} /></span>
            <span className="tabular min-w-12 text-right font-semibold">{formatNumber(r.value, i18n.resolvedLanguage)}{r.note && <span className="font-normal text-muted"> {r.note}</span>}</span>
          </dd>
        </div>
      ))}
    </motion.dl>
  );
}
