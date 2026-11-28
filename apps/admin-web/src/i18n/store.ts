import { DEFAULT_LANGUAGE, LANGUAGE_INFO, renderMessage, type Language, type Msg } from '@playgiving/shared';
import { setLanguage as setGameLanguage } from '@web/i18n/store.ts';
import { useSyncExternalStore } from 'react';
import { ENGLISH, loadCatalogs, type Catalogs } from './catalogs.ts';
import type { Catalog } from './messages/en/index.ts';

export type I18n = {
  language: Language;
  /** The site's words in the current language. */
  t: Catalog;
  /** For Intl: dates, numbers, lists, collation. */
  locale: string;
  dir: 'ltr' | 'rtl';
  /** A server or validation message, in the current language. */
  message: (message: Msg) => string;
};

function build(language: Language, catalogs: Catalogs): I18n {
  const { locale, dir } = LANGUAGE_INFO[language];
  return { language, t: catalogs.app, locale, dir, message: (m) => renderMessage(catalogs.shared, m) };
}

let current: I18n = build(DEFAULT_LANGUAGE, ENGLISH);
let wanted: Language = DEFAULT_LANGUAGE;
const listeners = new Set<() => void>();

function apply(next: I18n): void {
  current = next;
  document.documentElement.lang = next.locale;
  document.documentElement.dir = next.dir;
  document.title = next.t.common.pageTitle;
  for (const listener of listeners) listener();
}

/**
 * Switches the whole site to `language` once its words have loaded; until then the current language stays. The game's
 * UI kit (buttons, sheets, errors) and its API client read the game's own words, so they switch with it.
 */
export async function setLanguage(language: Language): Promise<void> {
  wanted = language;
  const gameWords = setGameLanguage(language);
  if (current.language !== language) {
    const catalogs = await loadCatalogs(language).catch(() => null);
    // A newer choice made while this one loaded wins.
    if (catalogs && wanted === language) apply(build(language, catalogs));
  }
  await gameWords;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useI18n = (): I18n => useSyncExternalStore(subscribe, () => current);
/** The site's words: `const t = useT();` then `t.rooms.title`. */
export const useT = (): Catalog => useI18n().t;
/** For code outside React: the language right now. */
export const getI18n = (): I18n => current;
