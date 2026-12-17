import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useReducedMotion } from 'framer-motion';

/** True when a chart must be drawn at once: for people who prefer less motion, and on paper. */
export function useStill() {
  const reduce = useReducedMotion();
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    // The print preview is taken right after this event, so the change cannot wait.
    const on = () => flushSync(() => setPrinting(true));
    const off = () => setPrinting(false);
    window.addEventListener('beforeprint', on);
    window.addEventListener('afterprint', off);
    return () => { window.removeEventListener('beforeprint', on); window.removeEventListener('afterprint', off); };
  }, []);
  return reduce || printing;
}
