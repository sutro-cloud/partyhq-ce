import { z } from 'zod';

export const LANGUAGES = ['en', 'es', 'de', 'fr', 'pt', 'ja', 'zh', 'hi', 'ar', 'ru'] as const;
export const Language = z.enum(LANGUAGES);
export type Language = z.infer<typeof Language>;
export const DEFAULT_LANGUAGE: Language = 'en';

/**
 * Each language by its own name, so a guest can find theirs in any interface language; its English name, for prompts
 * to the AI; the locale for Intl formatting; and its writing direction.
 */
export const LANGUAGE_INFO: Record<Language, { name: string; english: string; locale: string; dir: 'ltr' | 'rtl' }> = {
  en: { name: 'English', english: 'English', locale: 'en', dir: 'ltr' },
  es: { name: 'Español', english: 'Spanish', locale: 'es', dir: 'ltr' },
  de: { name: 'Deutsch', english: 'German', locale: 'de', dir: 'ltr' },
  fr: { name: 'Français', english: 'French', locale: 'fr', dir: 'ltr' },
  pt: { name: 'Português', english: 'Portuguese', locale: 'pt', dir: 'ltr' },
  ja: { name: '日本語', english: 'Japanese', locale: 'ja', dir: 'ltr' },
  zh: { name: '中文（简体）', english: 'Mandarin Chinese (Simplified)', locale: 'zh-CN', dir: 'ltr' },
  hi: { name: 'हिन्दी', english: 'Hindi', locale: 'hi', dir: 'ltr' },
  ar: { name: 'العربية', english: 'Arabic', locale: 'ar', dir: 'rtl' },
  ru: { name: 'Русский', english: 'Russian', locale: 'ru', dir: 'ltr' },
};

/** The first supported language among locale tags such as `navigator.languages` or an Accept-Language header: `es-MX` is Spanish. */
export function matchLanguage(tags: readonly string[]): Language | null {
  for (const tag of tags) {
    const base = tag.trim().toLowerCase().split(/[-_;]/)[0];
    const found = LANGUAGES.find((language) => language === base);
    if (found) return found;
  }
  return null;
}
