import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: 'Willkommen auf der Party!',
  intro: 'Noch betreut niemand diese App. Richte ihren Admin ein: Du legst Räume an, bist Host der Partys und verwaltest die KI-Schlüssel.',
  step: (n, of) => `Schritt ${n} von ${of}`,
  youTitle: 'Wer bist du?',
  youBody:
    'Du bist in jedem Raum, den du anlegst, der Host und spielst deshalb mit. Die Gäste sehen deinen Anzeigenamen auf dem TV. Du meldest dich hier an, und beim Spiel am Handy oder TV, mit deinem Benutzernamen.',
  usernameHint: 'Nur deiner, und er lässt sich später nicht ändern.',
  confirmPassword: 'Passwort noch mal',
  passwordsDiffer: 'Die beiden Passwörter stimmen nicht überein.',
  next: 'Weiter',
  back: 'Zurück',
  keysTitle: 'KI-Schlüssel',
  keysBody: 'Sie schalten die KI-Funktionen ein. Beide sind optional, und du kannst sie jederzeit unter KI-Schlüssel hinzufügen oder ändern.',
  finishing: 'Der Tisch wird gedeckt…',
  finish: 'Einrichtung abschließen',
  skipKeys: 'Ohne Schlüssel abschließen',
};
