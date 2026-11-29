import type { CheckpointRanking, GameType, PlayMode } from '@playgiving/shared';

export const gameTypes: Record<GameType, { label: string; timeLabel: string; summary: string }> = {
  countdown: {
    label: 'Countdown',
    timeLabel: 'Dauer des Countdowns',
    summary: 'Der Timer zählt runter, bei null ist das Spiel vorbei. Tipp jedes Team an, sobald es fertig ist.',
  },
  stopwatch: {
    label: 'Stoppuhr',
    timeLabel: 'Zeitlimit',
    summary: 'Der Timer zählt von null hoch, beim Zeitlimit ist das Spiel vorbei. Tipp jedes Team an, sobald es fertig ist.',
  },
  guess: {
    label: 'Wort erraten',
    timeLabel: 'Zeit pro Team',
    summary:
      'Die Teams sind nacheinander dran. Zieh für jedes Team ein Wort; es erscheint auf dem TV und die Stoppuhr läuft, bis das Team es errät oder die Zeit um ist. Die schnellste Antwort gewinnt.',
  },
  roundrobin: {
    label: 'Jeder gegen jeden',
    timeLabel: 'Zeit pro Match',
    summary:
      'Jedes Team spielt gegen jedes andere, immer zwei gleichzeitig. Tipp den Sieger jedes Matches an; die meisten Siege bringen Platz 1, schnellere Siege entscheiden bei Gleichstand.',
  },
  hotpotato: {
    label: 'Heiße Kartoffel',
    timeLabel: 'Musik spielt bis zu',
    summary:
      'Alle spielen mit. Der Song stoppt zufällig, spätestens nach dieser Zeit; tipp an, wer raus ist, und mach dann weiter. Ein Team ist raus, wenn alle seine Spieler raus sind. Das letzte Team im Spiel belegt Platz 1.',
  },
  randomaction: {
    label: 'Zufallsaktion',
    timeLabel: 'Zeit',
    summary:
      'Alle spielen mit. Tipp auf „Aktion zeigen“, um eine zufällige Aktion aus deiner Liste auf den TV zu bringen; dieselbe kann auch noch mal kommen. Tipp an, wer raus ist; ein Team ist raus, wenn alle seine Spieler raus sind. Das letzte Team im Spiel belegt Platz 1.',
  },
};

export const playModes: Record<PlayMode, { label: string; summary: string }> = {
  together: { label: 'Alle gleichzeitig', summary: 'Alle Teams spielen gleichzeitig gegen eine Uhr.' },
  turns: { label: 'Nacheinander', summary: 'Die Teams sind nacheinander dran, jedes mit eigener Uhr. Starte jede Runde an der Fernbedienung.' },
};

export const rankings: Record<CheckpointRanking, { label: string; summary: string }> = {
  'first-wins': { label: 'Wer zuerst fertig ist, gewinnt', summary: 'Das erste Team im Ziel ist 1., das nächste 2. und so weiter.' },
  'first-loses': {
    label: 'Wer zuerst fertig ist, verliert',
    summary: 'Das erste Team im Ziel (oder das zuerst ausscheidet) ist Letztes; die Teams, die am Ende noch dabei sind, teilen sich Platz 1.',
  },
};
