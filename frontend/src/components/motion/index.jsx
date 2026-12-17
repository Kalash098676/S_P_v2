import { animate, motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, formatNumber } from '@/lib/utils.js';

export const ease = [0.22, 1, 0.36, 1];

/** Fades and lifts its children in once, when scrolled into view. */
export function Reveal({ children, delay = 0, y = 12, className, as = 'div' }) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={{ opacity: 0.001, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.35, delay, ease }}
    >
      {children}
    </Comp>
  );
}

export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
export const staggerItem = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease } } };

/** Counts up when visible. Screen readers get the final value only. */
export function NumberTicker({ value = 0, digits = 0, className }) {
  const ref = useRef(null);
  const from = useRef(0);
  const seen = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const { i18n } = useTranslation();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!seen) return undefined;
    if (reduce) { setShown(value); from.current = value; return undefined; }
    const c = animate(from.current, value, { duration: 1.4, ease, onUpdate: (v) => { from.current = v; setShown(v); } });
    return () => c.stop();
  }, [seen, value, reduce]);
  const fmt = (n) => formatNumber(n, i18n.resolvedLanguage, digits);
  return (
    <span ref={ref} className={cn('tabular', className)}>
      <span aria-hidden="true">{fmt(shown)}</span>
      <span className="sr-only">{fmt(value)}</span>
    </span>
  );
}

/** Tilts toward the pointer. Ignored for touch and reduced motion. */
export function TiltCard({ children, className }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const spring = { stiffness: 180, damping: 18 };
  const rotateY = useSpring(useTransform(x, [0, 1], [-9, 9]), spring);
  const rotateX = useSpring(useTransform(y, [0, 1], [9, -9]), spring);
  const gx = useTransform(x, (v) => `${v * 100}%`);
  const gy = useTransform(y, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgb(255 255 255 / .28), transparent 55%)`;
  return (
    <motion.div
      className={cn('group relative h-full', className)}
      style={reduce ? undefined : { rotateX, rotateY, transformPerspective: 900, transformStyle: 'preserve-3d' }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType === 'touch') return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width);
        y.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => { x.set(0.5); y.set(0.5); }}
    >
      {children}
      <motion.div aria-hidden="true" style={{ background: glare }} className="pointer-events-none absolute inset-0 rounded-card opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
    </motion.div>
  );
}

let firstPage = true;
/** Pages ease in, except the first one, which should simply be there. */
export function PageTransition({ children }) {
  const reduce = useReducedMotion();
  const [first] = useState(firstPage);
  useEffect(() => { firstPage = false; }, []);
  return (
    <motion.div initial={first ? false : { opacity: 0, y: reduce ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }}>
      {children}
    </motion.div>
  );
}
