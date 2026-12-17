import { useCallback, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { prefersReducedMotion } from '@/lib/device.js';

const listeners = new Set();
const read = () => document.documentElement.dataset.theme || 'light';
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.background = theme === 'dark' ? '#0b1410' : '#fafaf5'; // set inline first by theme.js
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0B1410' : '#FAFAF5');
  try { localStorage.setItem('sp-theme', theme); } catch { /* storage blocked */ }
  listeners.forEach((fn) => fn());
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read);
  const toggle = useCallback(() => {
    const next = read() === 'dark' ? 'light' : 'dark';
    if (document.startViewTransition && !prefersReducedMotion()) document.startViewTransition(() => flushSync(() => apply(next)));
    else apply(next);
  }, []);
  return { theme, toggle };
}
