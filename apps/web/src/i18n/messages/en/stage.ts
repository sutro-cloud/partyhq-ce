import type { ReactionKind, TieSplit } from '@playgiving/shared';

/**
 * Owned by the stage screens: what the TV and the phones' "Happening now" show. Keys are named for what the text is
 * for, not for its wording. Where a sentence holds a score or a place, the component passes them already written
 * with `t.common.points` and `t.common.ordinal`.
 */
export const stage = {
  /** The heading over a game's rules, and the title of its how-to video. */
  howToPlay: 'How to play',
  /** Stands in for a player who no longer exists when a super celebration names its cast. */
  someone: 'Someone',
  /** The names of the players starring in a super celebration, in one phrase: "Ann & Bob". */
  castList: (names: string[]) => names.join(' & '),
  gameRemoved: {
    title: 'That game was removed',
    hint: 'Waiting for the host to pick another one.',
  },
  noAnimation: "This screen can't draw the game animation.",
  songPlayer: 'Game song',
  joinCard: {
    wifiTitle: 'Join the Wi-Fi',
    /** The step after the Wi-Fi one. */
    thenOpenGame: 'Then open the game',
    joinGame: 'Join the game',
    wifiName: 'Name',
    wifiPassword: 'Password',
    open: 'Open',
    room: 'Room',
    /** What a screen reader says for the Wi-Fi QR code. */
    scanWifi: (name: string) => `Scan to join the Wi-Fi ${name}`,
    scanGame: (address: string) => `Scan to open ${address}`,
  },
  standings: {
    /** A place on a podium or a row: "Place 2". */
    place: (n: number) => `Place ${n}`,
  },
  /** Why a team level on points with another still got a place of its own: `short` beside the place, `long` in full. */
  tieSplit: {
    tiebreak: { short: 'tiebreaker', long: 'Level on points, placed by a tiebreaker game.' },
    countback: { short: 'count-back', long: 'Level on points, placed by count-back: more 1st places, then more 2nds.' },
  } satisfies Record<Exclude<TieSplit, null>, { short: string; long: string }>,
  lobby: {
    hostPicking: 'The host is picking the next game',
    waitingForHost: 'Waiting for the host',
    noPlayers: 'No players yet',
    teamsBeingPicked: 'Teams are still being picked',
    /** A team's standing on its card: "1st place · 12 pts". Both values arrive written out. */
    placeLine: (place: string, points: string) => `${place} place · ${points}`,
    gamesWon: 'Games won',
    wonGame: (game: string) => `Won ${game}`,
  },
  /** What lobby players say in their speech bubbles. `{team}` is the speaker's team, `{rival}` a player on another team, `{rivalTeam}` another team. */
  chatter: {
    cheer: ["Let's gooo!", '{team} all the way!', 'Bring it on!', 'I was born for this!', 'Game time, baby!'],
    laugh: ['HAHAHA!', "Did you see {rival}'s face?", "I can't stop laughing!", 'Who invited {rival}?', 'This is gonna be good.'],
    flex: ['Too easy.', "That trophy's mine.", 'Nobody beats {team}.', 'Been practicing all year.', 'Warming up… done.'],
    taunt: ['Too slow!', 'Nice try, {rivalTeam}!', "You're going down, {rival}!", 'Catch me if you can!', 'Scared, {rival}?'],
    dance: ['Watch these moves!', 'Who put the music on?', 'Pre-game dance!', 'Turkey trot time!', 'Feel the rhythm, {rival}!'],
    shock: ['NO WAY!', 'Wait, we play THAT?', 'Who ate all the pie?!', '{rival} is here?!', 'Did the turkey just move?'],
    love: ['Happy Thanksgiving!', 'Love you all!', 'So thankful for {team}!', 'Best party ever!', 'Pass the pie, please.'],
    sad: ['Nooo…', "I'm still too full…", 'Can we get a rematch?', 'Where did the pie go?', '{rivalTeam} got lucky.'],
    cry: ['*sobbing*', "We'll be back!", 'Is it over yet?', 'I want my mom.', 'Someone hug me.'],
  } satisfies Record<ReactionKind, string[]>,
  overview: {
    /** The pill above the game's name. */
    upNext: (number: number) => `Up next · Game ${number}`,
    gameNumber: (number: number, total: number) => `Game ${number} of ${total}`,
    /** The pill when the game is a tiebreaker; `points` arrives written out ("12 pts"). */
    tiebreakerTied: (points: string) => `Tiebreaker · tied on ${points}`,
    noInstructions: 'The host will explain this one!',
    whosPlaying: "Who's playing",
    wholeTeam: 'Whole team',
    /** The facts pill, by game type; durations arrive written out ("1 min 30 s"). */
    facts: {
      stopwatch: (duration: string) => `Stopwatch · up to ${duration}`,
      guess: (duration: string) => `Guess the word · ${duration} per team`,
      roundrobin: (duration: string) => `Round robin · ${duration} per match`,
      hotpotato: 'Hot potato · last team standing',
      randomaction: 'Random action · last team standing',
    },
    oneTeamAtATime: 'One team at a time',
    allTeamsAtOnce: 'All teams at once',
  },
  playing: {
    go: 'GO!',
    paused: 'PAUSED',
    /** Split over two lines at the line break. */
    timeUp: "TIME'S\nUP!",
    guessersTurnAway: 'Guessers, turn away!',
    wordOnTv: 'The word is on the TV',
  },
  turn: {
    teamTurn: (team: string) => `${team}'s turn`,
    getReady: 'Get ready…',
    paused: 'Paused',
    timeUp: "Time's up!",
    guesserTurnAway: 'Guesser, turn away from the screen!',
    hostDrawingWord: 'The host is drawing a word…',
    timeUpWordWas: "Time's up! The word was",
    wordIs: 'The word is',
    wordOnTv: 'The word is on the TV',
    phonesNeverShow: "Phones never show it, so the guesser can't peek.",
    noGuess: 'no guess',
    now: 'now',
  },
  match: {
    /** The header pill: the game, then which match this is. */
    header: (game: string, number: number, total: number) => `${game} · Match ${number} of ${total}`,
    vs: 'VS',
    /** Between the two teams of a scheduled match: "Reds v Blues". */
    versus: 'v',
    timeUpNoWinner: "Time's up! No winner",
    draw: 'draw',
  },
  elimination: {
    round: (n: number) => `Round ${n}`,
    musicOn: 'Music on',
    musicStopped: 'Music stopped',
    stop: 'STOP!',
    whosStillIn: "Who's still in?",
    getReady: 'Get ready',
    action: (n: number) => `Action ${n}`,
    randomAction: 'Random action',
    getReadyFirstAction: 'Get ready for the first action…',
    /** `team` arrives with its emoji. */
    lastStanding: (team: string) => `${team} is the last team standing!`,
    stillIn: (still: number, total: number) => `${still} of ${total} in`,
    out: 'Out!',
    outStamp: 'OUT',
  },
  results: {
    deliberating: 'The judges are deliberating…',
    title: 'Results!',
    standings: 'Standings',
    tiebreakerTitle: (game: string) => `Tiebreaker · ${game}`,
  },
  podium: {
    champions: 'Champions!',
    /** Read aloud for the scrolling badges; `games` is the list of names. */
    gamesWon: (games: string) => `Games won: ${games}`,
  },
  takeover: {
    superCelebration: (names: string) => `${names}'s super celebration!`,
  },
  /** The line beside each team when the host confirms places. Times arrive as "1:23.4". */
  checkpointNotes: {
    stillIn: 'Still in',
    noTime: 'No time',
    outAtMusic: (time: string) => `Out at ${time} of music`,
    outAt: (time: string) => `Out at ${time}`,
    guessedIn: (time: string) => `Guessed in ${time}`,
    doneIn: (time: string) => `Done in ${time}`,
  },
};
