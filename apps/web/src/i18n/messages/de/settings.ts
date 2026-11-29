import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('de');

export const settings: Catalog['settings'] = {
  themeClear: 'Eigenes Thema löschen',
  themeClearTitle: 'Eigenes Thema löschen?',
  themeClearBody: 'Bild, Farben und Beschreibung werden gelöscht. Du kannst jederzeit ein neues beschreiben.',
  themeClearBodyActive:
    'Bild, Farben und Beschreibung werden gelöscht, und alle Bildschirme wechseln zurück zu Thanksgiving. Du kannst jederzeit ein neues beschreiben.',
  partyTitle: 'Die Party',
  songsTitle: 'Songs',
  title: 'Einstellungen',
  saveSettings: 'Einstellungen speichern',

  aiOffTitle: 'Einige KI-Funktionen sind aus',
  aiOffBody: 'Der Admin dieses Raums hat die KI-Schlüssel, die diese Funktionen brauchen, nicht hinzugefügt, deshalb bleiben sie aus:',
  aiOffFeatures: {
    avatars: 'KI-Avatare, Reaktionsgesichter und eigene Themen (OpenAI-Schlüssel)',
    translations: 'Deine Spiele für Handys in anderen Sprachen übersetzen (OpenAI-Schlüssel)',
    voices: 'Aktionen bei Zufallsaktion vorlesen (OpenAI-Schlüssel; bis dahin nutzt der TV seine eigene Stimme)',
    videos: 'Super-Jubel-Videos (Gemini-Schlüssel)',
  },
  aiOffHowTo:
    'Um sie einzuschalten, öffne das Admin-Portal, melde dich als der Admin an, der diesen Raum erstellt hat, und füge die Schlüssel unter KI-Schlüssel hinzu. Sie wirken sofort.',
  openAdminPortal: 'Admin-Portal öffnen',
  languageTitle: 'Sprache',
  roomLanguage: 'Sprache des Raums',
  roomLanguageHint: 'Der TV spricht sie, Handys starten in ihr und Spiele werden in ihr geschrieben.',
  translateInto: 'Spielinhalte übersetzen in',
  translationsReady: 'Alle Übersetzungen sind aktuell.',
  translating: (left) => plural(left, { one: 'Übersetzt… noch # Teil.', other: 'Übersetzt… noch # Teile.' }),
  translationsWaiting: (left) => plural(left, { one: '# Teil wartet auf die Übersetzung.', other: '# Teile warten auf die Übersetzung.' }),
  translationFailed: (reason) => `Übersetzung gestoppt: ${reason}`,
  translationUnavailable:
    'Für die Übersetzung braucht es einen OpenAI-Schlüssel im Admin-Portal. Bis dahin zeigen Handys in anderen Sprachen deine eigenen Worte.',
  translateNow: 'Jetzt übersetzen',
  translateIntoHint:
    'Spielnamen und Anleitungen sowie Titel, Preis und Beitrittsnachricht der Party werden von der KI in diese Sprachen übersetzt, für Handys, die darauf eingestellt sind. Spielwörter und Aktionen werden nie übersetzt.',

  eventTitle: 'Titel der Party',
  eventTitleHint: 'Der große, wackelige Titel auf dem TV.',
  prize: 'Der Preis',
  prizeHint: 'Wird auf dem Siegerpodest gezeigt.',
  prizePlaceholder: 'Das erste Stück vom Kuchen',
  reactionCooldown: 'Pause zwischen Reaktionen',
  reactionCooldownHint: 'Sekunden, die jedes Handy zwischen Reaktionen auf dem TV warten muss. 0 heißt keine Wartezeit.',
  secondsUnit: 'Sek.',
  superCelebrations: 'Super-Jubel',
  superCelebrationsHint: 'Spieler können ein kurzes KI-Video ihrer Figur beim Feiern erstellen und auf den TV schicken, wo es im Vollbild läuft.',
  superCelebrationsOff: 'Dieser Raum hat im Admin-Portal keinen Gemini-Schlüssel, deshalb kann noch niemand eins erstellen.',

  pointsTitle: 'Punkte pro Platz',
  pointsBlurb:
    'Jedes Spiel verteilt Punkte auf dieselbe Weise: Jedes Team bekommt die Punkte für den Platz, auf dem es in diesem Spiel gelandet ist. Lege hier fest, wie viele Punkte jeder Platz wert ist, sie summieren sich in der Rangliste.',
  points: (n) => plural(n, { one: '# Punkt', other: '# Punkte' }),
  exampleOnePlace: 'In jedem Spiel gibt es für den {first} Platz {firstPoints}.',
  exampleTwoPlaces: 'In jedem Spiel gibt es für den {first} Platz {firstPoints} und für den {second} Platz {secondPoints}.',
  exampleTies:
    'Teams mit Gleichstand teilen sich den Platz und bekommen beide dessen Punkte. Das nächste Team überspringt einen Platz (zwei Teams gleichauf auf 1., dann 3.).',
  exampleBelow: 'Plätze unterhalb des letzten aufgeführten bekommen 0 Punkte.',
  exampleRecalculates: 'Änderungen hier aktualisieren auch die Punkte bereits gespielter Spiele.',
  pointsForPlace: (place) => `Punkte für den ${place} Platz`,
  pointsUnit: 'Pkt.',
  removePlace: 'Platz entfernen',
  addPlace: 'Platz hinzufügen',

  joiningTitle: 'Der Party beitreten',
  joiningBlurb: 'Für eine Party im eigenen WLAN: Gäste scannen den TV, um online zu gehen, und melden sich dann an.',
  wifiName: 'WLAN-Name',
  wifiNameHint: 'Wird in der TV-Lobby mit einem QR-Code zum Beitreten gezeigt. Leer lassen, um nichts zu zeigen.',
  wifiNamePlaceholder: 'Familie Meier',
  wifiPassword: 'WLAN-Passwort',
  wifiPasswordHint: 'Alle im Raum sehen es auf dem TV. Leer lassen für ein offenes Netz.',
  joinMessage: 'Nachricht auf dem TV',
  joinMessageHint: (length, max) => `Wird unter der Adresse des Spiels gezeigt, nach dem WLAN. ${length}/${max}`,
  joinMessagePlaceholder: 'Schnapp dir einen Teller und wähl deinen Namen!',
  pickNameAtLogin: 'Namen beim Anmelden wählen',
  pickNameAtLoginHint:
    'Nach dem Raumnamen wählen Gäste sich aus einer Liste aller Namen aus, sie brauchen also nur den Raum und ihre PIN. Jeder, der den Raumnamen kennt, kann die Liste sehen.',

  songs: {
    defaultMusic: {
      title: 'Standardsong',
      blurb: 'Läuft in jedem Spiel ohne eigenen Song. Ein Spiel kann trotzdem einen eigenen Song wählen oder die Musik ausschalten.',
      remove: 'Standardsong entfernen',
    },
    podiumMusic: {
      title: 'Siegerpodest-Song',
      blurb: 'Läuft auf dem TV, solange das Siegerpodest die Gewinner zeigt. Ohne Song hier gibt es dort keine Musik.',
      remove: 'Siegerpodest-Song entfernen',
    },
    lobbyMusic: {
      title: 'Lobby-Song',
      blurb:
        'Läuft auf dem TV in der Lobby und weiter auf der Detailseite eines Spiels; während das Video des Spiels läuft, pausiert er. Ohne Song hier ist die Lobby still.',
      remove: 'Lobby-Song entfernen',
    },
    tourMusic: {
      title: 'Tour-Song',
      blurb: 'Läuft auf dem TV, während er zeigt, wie die App funktioniert. Ohne Song hier ist die Tour still.',
      remove: 'Tour-Song entfernen',
    },
  },

  themeTitle: 'Thema',
  themeBlurb: 'Ändert sofort Hintergrund, Farben und Maskottchen auf jedem Bildschirm.',
  themeThanksgiving: 'Thanksgiving',
  themeChristmas: 'Weihnachten',
  themeCustom: 'Eigenes',
  themeDescribe: 'Ein eigenes Thema beschreiben',
  themeDescribeHint: 'Die KI zeichnet daraus ein Maskottchen, und die Farben stammen vom Maskottchen. Es wird aktiv, sobald es fertig ist.',
  themePlaceholder: 'Eine gruselige Halloween-Nacht mit einem grantigen Vampir-Kürbis',
  themeNeedsAi: 'Eigene Themen brauchen einen OpenAI-Schlüssel im Admin-Portal.',
  themeFailed: (reason) => `Das Thema hat nicht geklappt: ${reason}`,
  themeDrawing: 'Dein Thema wird gezeichnet… etwa eine Minute',
  themeRegenerate: 'Neues eigenes Thema erstellen',
  themeGenerate: 'Eigenes Thema erstellen',

  photosTitle: 'Partyfotos',
  photosBlurb:
    'Fotos von der Party für den TV. Der Server speichert von jedem eine kleinere, auf den TV zugeschnittene Kopie und löscht das Original in voller Größe.',
  photosFloat: 'Hinter dem Siegerpodest schweben lassen',
  photosFloatHint: 'Das Siegerpodest auf dem TV lässt diese Fotos über den Hintergrund treiben, während es die Gewinner zeigt.',
  photosAddSome: 'Füge ein paar Fotos hinzu, um sie dort zu sehen.',
  photosFull: (max) => `Mehr passen nicht in einen Raum (${max}). Lösche welche, um weitere hinzuzufügen.`,
  photosAdd: 'Fotos hinzufügen',
  photosUploading: (current, total) => `Lädt ${current} von ${total} hoch…`,
  photosKeepAdding: 'Du kannst weitere hinzufügen, während diese hochladen.',
  photosPickMany: 'Wähl so viele aus, wie du magst, oder zieh sie hierher.',
  photosSkipped: (max, skipped) =>
    plural(skipped, {
      one: `Ein Raum fasst bis zu ${max} Fotos, daher wurde # Foto ausgelassen.`,
      other: `Ein Raum fasst bis zu ${max} Fotos, daher wurden # Fotos ausgelassen.`,
    }),
  photosCount: (count, max) => `${count} von ${max} Fotos`,
  photoFailure: (file, reason) => `${file}: ${reason}`,
  photoUploadFailed: 'Hochladen fehlgeschlagen',
  photoDelete: 'Foto löschen',
  photoDeleteTitle: 'Dieses Foto löschen?',

  resetTitle: 'Punkte zurücksetzen',
  resetBlurb:
    'Löschst du die Ergebnisse eines Spiels, verschwinden seine Punkte und es gilt wieder als nicht abgeschlossen, du kannst es also noch mal spielen.',
  resetNone: 'Noch kein Spiel hat Punkte.',
  resetGameLabel: (game) => `Punkte für ${game} zurücksetzen`,
  resetGameTitle: (game) => `${game} zurücksetzen?`,
  resetGameBody: 'Ergebnisse und Punkte verschwinden aus der Rangliste, und das Spiel gilt wieder als nicht abgeschlossen.',
  reset: 'Zurücksetzen',
  resetScores: 'Punkte zurücksetzen',
  resetAll: 'Alle Punkte zurücksetzen',
  resetAllTitle: 'Alle Punkte zurücksetzen?',
  resetAllBody:
    'Die Ergebnisse und Punkte jedes Spiels werden gelöscht, und jedes Spiel gilt wieder als nicht abgeschlossen. Die Rangliste startet bei null. Das lässt sich nicht rückgängig machen.',
  typeToConfirm: (word) => `Tippe ${word} zur Bestätigung`,
  resetEverything: 'Alles zurücksetzen',
};
