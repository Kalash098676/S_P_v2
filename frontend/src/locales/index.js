import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

/**
 * Every string is written once as [English, Hindi], so a missing translation
 * is visible in the source and caught by tests/locales.test.js.
 */
const modules = import.meta.glob('./strings/*.js', { eager: true, import: 'default' });

export const strings = Object.fromEntries(
  Object.entries(modules).map(([path, value]) => [path.match(/([\w-]+)\.js$/)[1], value]),
);

const pick = (node, i) =>
  Array.isArray(node) ? node[i] : Object.fromEntries(Object.entries(node).map(([k, v]) => [k, pick(v, i)]));

i18n.use(LanguageDetector).use(initReactI18next).init({
  resources: { en: { translation: pick(strings, 0) }, hi: { translation: pick(strings, 1) } },
  supportedLngs: ['en', 'hi'],
  nonExplicitSupportedLngs: true,
  load: 'languageOnly',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  detection: { order: ['localStorage', 'navigator'], lookupLocalStorage: 'sp-lang', caches: ['localStorage'] },
});

/** The Hindi font is only downloaded by people who read Hindi. */
const syncLang = (lng) => {
  document.documentElement.lang = lng.slice(0, 2);
  if (lng.startsWith('hi')) import('@/styles/hindi.css').catch(() => {}); // the system font still works
};
syncLang(i18n.resolvedLanguage ?? 'en');
i18n.on('languageChanged', syncLang);

export default i18n;
