import { motion } from 'framer-motion';
import { ease } from './index.jsx';

export function SuccessCheck({ className = 'size-24' }) {
  return (
    <motion.svg viewBox="0 0 64 64" className={className} aria-hidden="true" initial="hidden" animate="show">
      <motion.circle cx="32" cy="32" r="30" fill="var(--c-primary)" variants={{ hidden: { scale: 0, opacity: 0 }, show: { scale: 1, opacity: 1 } }} transition={{ type: 'spring', stiffness: 240, damping: 18 }} style={{ transformOrigin: 'center' }} />
      <motion.path d="M19 33l9 9 18-19" fill="none" stroke="var(--c-on-primary)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" variants={{ hidden: { pathLength: 0 }, show: { pathLength: 1 } }} transition={{ duration: 0.45, delay: 0.25, ease }} />
    </motion.svg>
  );
}

export async function celebrate(origin = { y: 0.65 }) {
  const { default: confetti } = await import('canvas-confetti');
  confetti({ particleCount: 120, spread: 80, origin, colors: ['#12703F', '#4CC98A', '#F5A623', '#FFE2A8'], disableForReducedMotion: true });
}
