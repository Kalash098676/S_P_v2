/**
 * Options for queries anyone can make. The free API server sleeps, and takes up
 * to a minute to wake, so keep trying before showing an error.
 */
export const publicQuery = {
  retry: (failures, err) => failures < 6 && !(err.status >= 400 && err.status < 500),
  retryDelay: 5000,
};
