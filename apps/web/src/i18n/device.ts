import { Language, matchLanguage } from '@playgiving/shared';

const KEY = 'playgiving:language';

/** The language picked on this device's login page, if any: it becomes the player's own choice once they sign in. */
export function pickedLanguage(): Language | null {
  const picked = Language.safeParse(localStorage.getItem(KEY));
  return picked.success ? picked.data : null;
}

export function rememberPickedLanguage(language: Language): void {
  localStorage.setItem(KEY, language);
}

/** The browser's own preference, when it is one we speak. */
export const browserLanguage = (): Language | null => matchLanguage(navigator.languages ?? [navigator.language]);
