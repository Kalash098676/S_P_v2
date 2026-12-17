import { useEffect, useState } from 'react';

/** True once something has been waiting for longer than ms. */
export function useSlow(waiting, ms) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) { setSlow(false); return undefined; }
    const id = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(id);
  }, [waiting, ms]);
  return waiting && slow;
}
