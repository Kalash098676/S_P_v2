import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ease } from '@/components/motion/index.jsx';
import { formatNumber } from '@/lib/utils.js';

/** Horizontal bars with the value written beside each one. */
export function HBars({ rows }) {
  const { i18n } = useTranslation();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <dl className="grid gap-2.5">
      {rows.map((r, i) => (
        <div key={r.label} className="grid grid-cols-[minmax(6rem,10rem)_1fr_3.5rem] items-center gap-3 text-sm">
          <dt className="truncate text-muted" title={r.label}>{r.label}</dt>
          <dd className="contents">
            <span aria-hidden="true" className="h-4"><motion.span className="block h-full origin-left rounded-r-[4px] bg-primary" style={{ width: `${(r.value / max) * 100}%`, minWidth: 2 }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, delay: i * 0.04, ease }} /></span>
            <span className="tabular text-right font-semibold">{formatNumber(r.value, i18n.resolvedLanguage)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
