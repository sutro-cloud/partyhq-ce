import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The account's AI keys and models, used by every room it makes. */
export const aiKeys: Catalog['aiKeys'] = {
  title: 'KI-Schlüssel',
  intro:
    'Jeder Raum, den du anlegst, nutzt diese Schlüssel. Sie werden verschlüsselt gespeichert, und niemand sieht sie je wieder, auch du nicht: nur die letzten 4 Zeichen.',
  openaiTitle: 'OpenAI',
  openaiBody:
    'Zeichnet Avatare, Reaktionsgesichter und eigene Themen, liest die Zufallsaktion auf dem TV vor und übersetzt deine Spiele für Handys in anderen Sprachen.',
  geminiTitle: 'Gemini',
  geminiBody: 'Dreht die Super-Jubel-Videos: kurze Clips der Figuren der Gäste. Jedes Video wird über diesen Schlüssel abgerechnet.',
  getKey: 'Hol dir einen unter {link}.',
  keyPlaceholder: 'Schlüssel einfügen',
  saved: (last4) => `Gespeichert: endet auf ${last4}`,
  notSet: 'Nicht gesetzt: Diese Funktionen sind aus.',
  replace: 'Ersetzen',
  remove: 'Entfernen',
  confirmRemove: 'Diesen Schlüssel entfernen? Seine Funktionen gehen in allen Räumen aus, die du angelegt hast.',
  cancel: 'Abbrechen',
  saving: 'Speichert…',
  modelsTitle: 'Modelle',
  modelsBody:
    'Die Standardmodelle sind die, mit denen die App gebaut und getestet wurde. Um ein neueres Modell auszuprobieren, tippe seinen genauen Namen ein; leere das Feld, um zum Standard zurückzukehren.',
  models: {
    image: 'Avatare, Gesichter und Themen (OpenAI)',
    translation: 'Übersetzung (OpenAI)',
    speech: 'Stimme (OpenAI)',
    video: 'Super-Jubel (Gemini)',
  },
  defaultModel: (model) => `Standard: ${model}`,
  saveModels: 'Modelle speichern',
  savedNote: 'Gespeichert.',
  serverTitle: 'Servereinstellungen',
  serverBody: 'Nur lesbar: Wer den Server betreibt, legt diese in seiner .env-Datei fest, sie gelten nach einem Neustart.',
  server: {
    customDomain: 'Eigene Domain (CUSTOM_DOMAIN)',
    trustProxy: 'Vertrauenswürdige Proxys (TRUST_PROXY)',
    allowMultipleAdmins: 'Mehr als ein Admin (ALLOW_MULTIPLE_ADMINS)',
    secureCookies: 'Sichere Cookies, nur über https (SECURE_COOKIES)',
    secretKey: 'Verschlüsselungsschlüssel',
  },
  notSetValue: 'Nicht festgelegt',
  none: 'Keine',
  on: 'An',
  off: 'Aus',
  secretFromEnv: 'SECRET_KEY aus der .env-Datei',
  secretFromFile: 'secret.key im Datenordner: Sichere sie zusammen mit den Daten',
  noKeysTitle: 'KI-Funktionen sind aus',
  noKeysBody:
    'Füge einen OpenAI-Schlüssel, einen Gemini-Schlüssel oder beide hinzu, um KI-Avatare, Übersetzungen, Stimmen und Videos in deinen Räumen einzuschalten.',
  addKeys: 'KI-Schlüssel hinzufügen',
};
