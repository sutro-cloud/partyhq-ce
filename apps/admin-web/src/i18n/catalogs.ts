import { englishMessages, type Language, type SharedMessages } from '@playgiving/shared';
import { en, type Catalog } from './messages/en/index.ts';

export type Catalogs = { app: Catalog; shared: SharedMessages };

export const ENGLISH: Catalogs = { app: en, shared: englishMessages };

/**
 * Each language's words, loaded on demand so a browser downloads only its own. English ships with the site as the
 * fallback while another language loads.
 */
const LOADERS: Record<Language, () => Promise<Catalogs>> = {
  en: async () => ENGLISH,
  es: async () => ({ app: (await import('./messages/es/index.ts')).es, shared: (await import('@playgiving/shared/messages/es')).es }),
  de: async () => ({ app: (await import('./messages/de/index.ts')).de, shared: (await import('@playgiving/shared/messages/de')).de }),
  fr: async () => ({ app: (await import('./messages/fr/index.ts')).fr, shared: (await import('@playgiving/shared/messages/fr')).fr }),
  pt: async () => ({ app: (await import('./messages/pt/index.ts')).pt, shared: (await import('@playgiving/shared/messages/pt')).pt }),
  ja: async () => ({ app: (await import('./messages/ja/index.ts')).ja, shared: (await import('@playgiving/shared/messages/ja')).ja }),
  zh: async () => ({ app: (await import('./messages/zh/index.ts')).zh, shared: (await import('@playgiving/shared/messages/zh')).zh }),
  hi: async () => ({ app: (await import('./messages/hi/index.ts')).hi, shared: (await import('@playgiving/shared/messages/hi')).hi }),
  ar: async () => ({ app: (await import('./messages/ar/index.ts')).ar, shared: (await import('@playgiving/shared/messages/ar')).ar }),
  ru: async () => ({ app: (await import('./messages/ru/index.ts')).ru, shared: (await import('@playgiving/shared/messages/ru')).ru }),
};

const cache = new Map<Language, Promise<Catalogs>>();

export function loadCatalogs(language: Language): Promise<Catalogs> {
  let loading = cache.get(language);
  if (!loading) {
    loading = LOADERS[language]();
    cache.set(language, loading);
    loading.catch(() => cache.delete(language));
  }
  return loading;
}
