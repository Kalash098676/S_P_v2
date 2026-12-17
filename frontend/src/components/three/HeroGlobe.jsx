import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { canUse3D } from '@/lib/device.js';
import { cn } from '@/lib/utils.js';

const RescueGlobe = lazy(() => import('./RescueGlobe.jsx'));

/** A failed chunk or lost WebGL context must never take the page down. */
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function HeroGlobe({ points, alt }) {
  const ref = useRef(null);
  const inView = useInView(ref);
  const [use3D, setUse3D] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!canUse3D()) return undefined;
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 600));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const id = idle(() => setUse3D(true), { timeout: 2500 });
    return () => cancel(id);
  }, []);
  const image = <img src="/globe-fallback.svg" alt="" width="600" height="600" fetchPriority="high" className="size-full scale-[.76] object-contain" />;
  return (
    <div ref={ref} role="img" aria-label={alt} className="relative aspect-square w-full">
      <div className={cn('absolute inset-0 transition-opacity duration-500', ready && 'opacity-0')}>{image}</div>
      {use3D && (
        <div className={cn('absolute inset-0 transition-opacity duration-700', !ready && 'opacity-0')}>
          <Boundary onError={() => setReady(false)}><Suspense fallback={null}><RescueGlobe points={points} active={inView} onReady={() => setReady(true)} /></Suspense></Boundary>
        </div>
      )}
    </div>
  );
}
