import { Setting, SETTING_DEFAULTS } from '../../models/index.js';

const TTL = 30_000;
let cache = null;
let cachedAt = 0;

/** Platform settings, cached briefly because matching reads them constantly. */
export async function getSettings() {
  if (cache && Date.now() - cachedAt < TTL) return cache;
  const doc = await Setting.findById('platform').lean();
  cache = { ...SETTING_DEFAULTS, ...doc?.values, weights: { ...SETTING_DEFAULTS.weights, ...doc?.values?.weights } };
  cachedAt = Date.now();
  return cache;
}

export async function saveSettings(patch) {
  cache = null;
  const current = await getSettings();
  const values = { ...current, ...patch, weights: { ...current.weights, ...patch.weights } };
  await Setting.findByIdAndUpdate('platform', { values }, { upsert: true });
  cache = null;
  return values;
}
