import { pluralizer } from '../../plural.ts';

const plural = pluralizer('en');

/** The host's Settings page: language, theme, the party's words, points, songs, party photos, and resetting scores. */
export const settings = {
  themeClear: 'Clear custom theme',
  themeClearTitle: 'Clear the custom theme?',
  themeClearBody: 'Its picture, colors, and description are deleted. You can describe a new one any time.',
  themeClearBodyActive: 'Its picture, colors, and description are deleted, and every screen goes back to Party. You can describe a new one any time.',
  partyTitle: 'The party',
  songsTitle: 'Songs',
  title: 'Settings',
  saveSettings: 'Save settings',

  aiOffTitle: 'Some AI features are off',
  aiOffBody: "This room's admin hasn't added the AI keys these features need, so they stay off:",
  aiOffFeatures: {
    avatars: 'AI avatars, reaction faces, and custom themes (OpenAI key)',
    translations: 'Translating your games for phones in other languages (OpenAI key)',
    voices: "Reading random action's actions aloud (OpenAI key; until then the TV uses its own voice)",
    videos: 'Super celebration videos (Gemini key)',
  },
  aiOffHowTo: 'To turn them on, open the admin portal, sign in as the admin who made this room, and add the keys under AI keys. They work right away.',
  openAdminPortal: 'Open the admin portal',
  languageTitle: 'Language',
  roomLanguage: 'Room language',
  roomLanguageHint: 'The TV speaks it, phones start in it, and games are written in it.',
  translateInto: 'Translate Game Content Into',
  translationsReady: 'All translations are up to date.',
  translating: (left: number) => plural(left, { one: 'Translating… # piece to go.', other: 'Translating… # pieces to go.' }),
  translationsWaiting: (left: number) => plural(left, { one: '# piece is waiting to be translated.', other: '# pieces are waiting to be translated.' }),
  translationFailed: (reason: string) => `Translation stopped: ${reason}`,
  translationUnavailable: 'Translation needs an OpenAI key in the admin portal. Until then, phones in other languages show your own words.',
  translateNow: 'Translate now',
  translateIntoHint:
    "Game names and instructions, and the party's title, prize, and join message, are translated by AI into these languages for phones set to them. Game words and actions are never translated.",

  eventTitle: 'Event title',
  eventTitleHint: 'The big wobbly title on the TV.',
  prize: 'The prize',
  prizeHint: 'Shown on the winner podium.',
  prizePlaceholder: 'First pick of the pies',
  reactionCooldown: 'Reaction cooldown',
  reactionCooldownHint: 'Seconds each phone waits between reactions on the TV. 0 means no wait.',
  /** After a number of seconds, in an input. */
  secondsUnit: 'sec',
  superCelebrations: 'Super celebrations',
  superCelebrationsHint: 'Players can make a short AI video of their character celebrating, and send it to the TV, where it plays full screen.',
  superCelebrationsOff: 'This room has no Gemini key in the admin portal, so nobody can make one yet.',

  pointsTitle: 'Points by place',
  pointsBlurb:
    'Every game hands out points the same way: each team gets the points for the place it finished in that game. Set how many points each place is worth here, and they add up on the leaderboard.',
  /** Spelled-out points in a sentence: "3 points". */
  points: (n: number) => plural(n, { one: '# point', other: '# points' }),
  /** {first} is a place such as "1st", {firstPoints} the points it earns. */
  exampleOnePlace: 'In every game, the {first}-place team gets {firstPoints}.',
  exampleTwoPlaces: 'In every game, the {first}-place team gets {firstPoints} and the {second}-place team gets {secondPoints}.',
  exampleTies: 'Teams that tie share the place and both get its points. The next team skips a place (two teams tied for 1st, then 3rd).',
  exampleBelow: 'Places below the last one listed get 0 points.',
  exampleRecalculates: 'Changing these updates the scores of games already played.',
  /** Screen readers: the points field of one place, such as "1st". */
  pointsForPlace: (place: string) => `Points for ${place} place`,
  /** After a number of points, in an input. */
  pointsUnit: 'pts',
  removePlace: 'Remove place',
  addPlace: 'Add place',

  joiningTitle: 'Joining the party',
  joiningBlurb: 'For a party on your own Wi-Fi: guests scan the TV to get online, then log in.',
  wifiName: 'Wi-Fi name',
  wifiNameHint: 'Shown in the TV lobby with a QR code that joins it. Leave it empty to show nothing.',
  wifiNamePlaceholder: 'Party House',
  wifiPassword: 'Wi-Fi password',
  wifiPasswordHint: 'Everyone in the room sees it on the TV. Leave it empty for an open network.',
  joinMessage: 'Message on the TV',
  joinMessageHint: (length: number, max: number) => `Shown under the game's address, after the Wi-Fi. ${length}/${max}`,
  joinMessagePlaceholder: 'Grab a plate, then pick your name!',
  pickNameAtLogin: 'Pick your name at login',
  pickNameAtLoginHint:
    "After the room name, guests choose themselves from a list of everyone's names, so they only need the room and their PIN. Anyone who knows the room name can see the list.",

  /** The four songs, by the slot they fill. */
  songs: {
    defaultMusic: {
      title: 'Default song',
      blurb: 'Plays in every game that has no song of its own. A game can still pick its own song, or turn music off.',
      remove: 'Remove the default song',
    },
    podiumMusic: {
      title: 'Podium song',
      blurb: 'Plays on the TV while the podium shows the winners. With no song here, the podium plays no music.',
      remove: 'Remove the podium song',
    },
    lobbyMusic: {
      title: 'Lobby song',
      blurb: "Plays on the TV in the lobby and on to a game's details, pausing while the game's video plays. With no song here, the lobby is quiet.",
      remove: 'Remove the lobby song',
    },
    tourMusic: {
      title: 'Tour song',
      blurb: 'Plays on the TV while it shows how to use the app. With no song here, the tour is quiet.',
      remove: 'Remove the tour song',
    },
  },

  themeTitle: 'Theme',
  themeBlurb: 'Changes the background, colours, and mascot on every screen, right away.',
  themeParty: 'Party',
  themeThanksgiving: 'Thanksgiving',
  themeChristmas: 'Christmas',
  themeCustom: 'Custom',
  themeEditColors: 'Edit colours',
  themeColorsBlurb: 'Change any colour the AI picked. Generating a new custom theme starts again from its own colours.',
  themeColorSkyTop: 'Sky, top',
  themeColorSkyBottom: 'Sky, bottom',
  themeColorPrimary: 'Buttons',
  themeColorPrimaryHint: 'The main button on every screen',
  themeColorHighlight: 'Highlights',
  themeColorHighlightHint: 'Picked tiles, titles, and gold buttons',
  themeColorPanel: 'Second colour',
  themeColorPanelHint: 'Info chips, icons, and some buttons',
  themeColorPop: 'Title letters',
  themeColorPopHint: "One of the colours in the party's title and the sparkles",
  themeColorChanged: 'Your colour',
  themeColorLowContrast: 'Dark text is hard to read on this colour. Try a lighter one, or keep it if you like it.',
  themeColorsSave: 'Save colours',
  themeColorsReset: 'Reset colours',
  themeColorsResetTitle: 'Reset the colours?',
  themeColorsResetBody: 'Your colours are dropped, and the theme goes back to the ones the AI picked from its picture.',
  themeDescribe: 'Describe a custom theme',
  themeDescribeHint: 'The AI draws a mascot from this, and the colours come from the mascot. It switches on when it is ready.',
  themePlaceholder: 'A spooky Halloween night with a grumpy vampire pumpkin',
  themeNeedsAi: 'Custom themes need an OpenAI key in the admin portal.',
  themeFailed: (reason: string) => `The theme didn't work: ${reason}`,
  themeDrawing: 'Drawing your theme… about a minute',
  themeRegenerate: 'Generate a new custom theme',
  themeGenerate: 'Generate custom theme',

  photosTitle: 'Party photos',
  photosBlurb: 'Photos from the party for the TV. The server keeps a smaller copy of each one, sized for the TV, and deletes the full-size original.',
  photosFloat: 'Float them behind the podium',
  photosFloatHint: 'The TV podium drifts these photos across its background while it shows the winners.',
  photosAddSome: 'Add some photos to see them there.',
  photosFull: (max: number) => `That's the most a room holds (${max}). Delete some to add more.`,
  photosAdd: 'Add photos',
  /** While uploading: which photo of how many. */
  photosUploading: (current: number, total: number) => `Uploading ${current} of ${total}…`,
  photosKeepAdding: 'You can keep adding while these upload.',
  photosPickMany: 'Pick as many as you like, or drop them here.',
  photosSkipped: (max: number, skipped: number) =>
    plural(skipped, {
      one: `A room holds up to ${max} photos, so # photo was left out.`,
      other: `A room holds up to ${max} photos, so # photos were left out.`,
    }),
  photosCount: (count: number, max: number) => `${count} of ${max} photos`,
  /** One failed upload in the list: the file's name, then why. */
  photoFailure: (file: string, reason: string) => `${file}: ${reason}`,
  photoUploadFailed: 'upload failed',
  photoDelete: 'Delete photo',
  photoDeleteTitle: 'Delete this photo?',

  resetTitle: 'Reset scores',
  resetBlurb: "Clearing a game's results removes its points and marks it not completed, so you can play it again.",
  resetNone: 'No game has scores yet.',
  resetGameLabel: (game: string) => `Reset scores for ${game}`,
  resetGameTitle: (game: string) => `Reset ${game}?`,
  resetGameBody: 'Its results and points are removed from the leaderboard, and it is marked not completed.',
  reset: 'Reset',
  resetScores: 'Reset scores',
  resetAll: 'Reset all scores',
  resetAllTitle: 'Reset all scores?',
  resetAllBody:
    "Every game's results and points are erased, and every game is marked not completed. The leaderboard starts over at zero. This can't be undone.",
  /** The word to type is shown in capitals and stays the same in every language. */
  typeToConfirm: (word: string) => `Type ${word} to confirm`,
  resetEverything: 'Reset everything',
};
