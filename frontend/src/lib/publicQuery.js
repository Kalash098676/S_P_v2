/**
 * Options for queries anyone can make. The free API server sleeps and takes up
 * to a minute to wake, so try often at first, then about every 15 seconds.
 * Waits 2, 4, 8, then 15 seconds between tries.
 */
export const publicQuery = {
  retry: (failures, err) => failures < 8 && !(err.status >= 400 && err.status < 500),
  retryDelay: (failures) => Math.min(2000 * 2 ** failures, 15_000),
};

/** Request options: give up on a hanging try quickly, because another follows. */
export const publicRequest = { timeout: 12_000 };
