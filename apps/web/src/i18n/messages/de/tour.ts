import type { Catalog } from '../en/index.ts';

export const tour: Catalog['tour'] = {
  heading: 'Spiel mit auf deinem Handy',
  phoneFrameTitle: 'Die App auf dem Handy eines Gasts',
  steps: {
    join: {
      title: 'Der Party beitreten',
      caption: (info) =>
        `${info.address ? `Öffne ${info.address} auf deinem Handy` : 'Öffne das Spiel auf deinem Handy'}, gib den Raumnamen${info.room ? ` (${info.room})` : ''} ein und dann ${info.pickName ? 'wähl deinen Namen' : 'deinen Benutzernamen'} und deine PIN.`,
    },
    react: {
      title: 'Auf dem TV reagieren',
      caption: 'Tipp im Start-Tab auf ein Gesicht und deine Figur erscheint hier auf dem TV. Tipp vorher ein paar Worte ein, dann ruft deine Figur sie.',
    },
    games: {
      title: 'Die Spiele ansehen',
      caption: 'Der Tab „Spiele“ zeigt alle Spiele: wer mitspielt, wie es geht und das Video dazu.',
    },
    scores: {
      title: 'Die Punkte verfolgen',
      caption: 'Unter „Punkte“ siehst du die Punkte jedes Teams und wer vorn liegt, nach jedem Spiel aktuell.',
    },
    celebrate: {
      title: 'Einen Super-Jubel erstellen',
      caption: 'Beschreib eine Szene, wähl eine oder zwei Figuren, und die KI macht ein kurzes Video mit ihnen. Ist es fertig, schick es auf den TV.',
    },
  },
  shout: {
    forTeam: (team) => `Hopp, ${team}!`,
    noTeam: 'Beste Party aller Zeiten!',
  },
  examples: {
    solo: { label: 'Eine Figur', prompt: 'Alejandra tanzt auf einem Kürbiskuchen' },
    duo: { label: 'Zwei Figuren', prompt: 'Dario neckt Jonathan, weil er den Flaschenwurf gewonnen hat' },
  },
  exampleVideoLabel: (prompt) => `Ein Beispiel für einen Super-Jubel: ${prompt}`,
  phone: {
    lookAtTv: 'Schau auf den TV',
    lookAtTvHint: 'Dort wird gezeigt, wie die App funktioniert, Tipp für Tipp.',
  },
};
