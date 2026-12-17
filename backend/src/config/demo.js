import { env } from './env.js';

/** Filter for public numbers: nothing extra, or real records only when INCLUDE_DEMO_DATA is false. */
export const countable = () => (env.INCLUDE_DEMO_DATA ? {} : { demo: { $ne: true } });

/**
 * Filter that pairs demo records with demo records and real with real. Without
 * it, real food could be offered to an invented NGO or sent to an invented fridge.
 */
export const sameWorld = (doc) => ({ demo: doc.demo ? true : { $ne: true } });
