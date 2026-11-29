import { DEFAULT_LANGUAGE, LANGUAGE_INFO, englishMessages, isMessageKey, renderMessage, type Language, type Msg } from '@playgiving/shared';
import { useSyncExternalStore } from 'react';
import { ENGLISH, loadCatalogs, type Catalogs } from './catalogs.ts';
import type { Catalog } from './messages/en/index.ts';

export type I18n = {
  language: Language;
  /** The app's words in the current language. */
  t: Catalog;
  /** For Intl: dates, numbers, lists, collation. */
  locale: string;
  dir: 'ltr' | 'rtl';
  /** A server or validation message, in the current language. */
  message: (message: Msg) => string;
  /**
   * Text the server stored for later, such as why an avatar failed: a message key it wrote itself, rendered in the
   * current language, or a provider's own words, shown as they came.
   */
  stored: (text: string) => string;
};

function build(language: Language, catalogs: Catalogs): I18n {
  const { locale, dir } = LANGUAGE_INFO[language];
  const message = (m: Msg) => renderMessage(catalogs.shared, m);
  return {
    language,
    t: catalogs.app,
    locale,
    dir,
    message,
    stored: (text) => (isMessageKey(text) && typeof englishMessages[text] === 'string' ? message({ key: text } as Msg) : text),
  };
}

let current: I18n = build(DEFAULT_LANGUAGE, ENGLISH);
let wanted: Language = DEFAULT_LANGUAGE;
const listeners = new Set<() => void>();

function apply(next: I18n): void {
  current = next;
  document.documentElement.lang = next.locale;
  document.documentElement.dir = next.dir;
  for (const listener of listeners) listener();
}

/** Switches the whole app to `language` once its words have loaded; until then the current language stays. */
export async function setLanguage(language: Language): Promise<void> {
  wanted = language;
  if (current.language === language) return;
  const catalogs = await loadCatalogs(language).catch(() => null);
  // A newer choice made while this one loaded wins.
  if (catalogs && wanted === language) apply(build(language, catalogs));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useI18n = (): I18n => useSyncExternalStore(subscribe, () => current);
/** The app's words: `const t = useT();` then `t.remote.startGame`. */
export const useT = (): Catalog => useI18n().t;
/** For code outside React (the API client): the language right now. */
export const getI18n = (): I18n => current;
