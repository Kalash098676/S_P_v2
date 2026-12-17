import { useEffect, useState } from 'react';

/** The current time, renewed every so often, for countdowns and "5 minutes ago". */
export function useNow(every = 30_000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}
