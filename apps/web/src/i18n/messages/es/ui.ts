import type { Catalog } from '../en/index.ts';

/** Words inside the shared building blocks (pickers, pads, uploads). */
export const ui: Catalog['ui'] = {
  moreAbout: (label: string) => `Más sobre ${label}`,
  clearSearch: 'Borrar la búsqueda',
  /** Shown while a screen's first data loads. */
  warmingUp: 'Calentando el horno…',
  pin: 'PIN',
  clearPin: 'Borrar',
  deleteLastDigit: 'Borrar el último dígito',
  uploading: 'Subiendo…',
  fileTypeUnsupported: (type: string) => `Aquí no se admite ese tipo de archivo (${type}).`,
  fileTooBig: (megabytes: number) => `Ese archivo pesa más de ${megabytes} MB.`,
  filesSkipped: (skipped: number, total: number, reason: string) => `Se omitieron ${skipped} de ${total}: ${reason}`,
  emoji: {
    use: (emoji: string) => `Usar ${emoji}`,
    more: 'Más emojis',
    /** The sheet's title; `what` is the field's label, such as "Emoji". */
    pick: (what: string) => `Elige: ${what.toLowerCase()}`,
    loading: 'Cargando emojis…',
    searchPlaceholder: 'Busca: trofeo, pastel, pelota…',
    noMatch: (search: string) => `No hay emojis para “${search}”`,
    tapToPick: 'Toca un emoji para elegirlo.',
  },
  song: {
    youtubeVideo: 'Video de YouTube',
    audioDownloading: 'Obteniendo el audio de YouTube…',
    audioReady: 'Audio descargado: suena desde el servidor de la fiesta.',
    /** The reason the download failed, then what plays until it works. */
    audioFailed: (reason: string) => `${reason} Mientras tanto, suena en el reproductor de YouTube en la esquina de la TV.`,
    uploadDifferent: 'Subir otra canción',
    upload: 'Subir una canción',
    formats: 'MP3, M4A, MP4, WAV u OGG.',
    linkPlaceholder: '…o pega un enlace de YouTube',
    linkLabel: 'Enlace de YouTube de la canción',
    useLink: 'Usar enlace',
  },
};
