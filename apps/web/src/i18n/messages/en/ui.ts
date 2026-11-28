/** Words inside the shared building blocks (pickers, pads, uploads). */
export const ui = {
  /** Names the help button beside a field's label. */
  moreAbout: (label: string) => `More about ${label}`,
  clearSearch: 'Clear the search',
  /** Shown while a screen's first data loads. */
  warmingUp: 'Warming up the oven…',
  pin: 'PIN',
  clearPin: 'Clear',
  deleteLastDigit: 'Delete last digit',
  uploading: 'Uploading…',
  fileTypeUnsupported: (type: string) => `That file type (${type}) isn't supported here.`,
  fileTooBig: (megabytes: number) => `That file is over ${megabytes} MB.`,
  filesSkipped: (skipped: number, total: number, reason: string) => `Skipped ${skipped} of ${total}: ${reason}`,
  emoji: {
    use: (emoji: string) => `Use ${emoji}`,
    more: 'More emoji',
    /** The sheet's title; `what` is the field's label, such as "Emoji". */
    pick: (what: string) => `Pick a ${what.toLowerCase()}`,
    loading: 'Loading emoji…',
    searchPlaceholder: 'Search: trophy, pie, ball…',
    noMatch: (search: string) => `No emoji for “${search}”`,
    tapToPick: 'Tap an emoji to pick it.',
  },
  song: {
    youtubeVideo: 'YouTube video',
    audioDownloading: 'Getting the audio from YouTube…',
    audioReady: 'Audio downloaded: plays from the party server.',
    /** The reason the download failed, then what plays until it works. */
    audioFailed: (reason: string) => `${reason} Until then it plays in YouTube's player in the TV's corner.`,
    uploadDifferent: 'Upload a different song',
    upload: 'Upload a song',
    formats: 'MP3, M4A, MP4, WAV or OGG.',
    linkPlaceholder: '…or paste a YouTube link',
    linkLabel: 'YouTube link for the song',
    useLink: 'Use link',
  },
};
