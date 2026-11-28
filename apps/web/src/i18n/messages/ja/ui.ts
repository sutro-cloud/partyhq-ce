import type { Catalog } from '../en/index.ts';

/** Words inside the shared building blocks (pickers, pads, uploads). */
export const ui: Catalog['ui'] = {
  moreAbout: (label: string) => `${label}について`,
  clearSearch: '検索をクリア',
  warmingUp: 'オーブンを温めています…',
  pin: 'PIN',
  clearPin: 'クリア',
  deleteLastDigit: '最後の1桁を消す',
  uploading: 'アップロード中…',
  fileTypeUnsupported: (type) => `このファイル形式（${type}）は使えません。`,
  fileTooBig: (megabytes) => `ファイルが${megabytes}MBを超えています。`,
  filesSkipped: (skipped, total, reason) => `${total}件中${skipped}件をスキップしました：${reason}`,
  emoji: {
    use: (emoji) => `${emoji}を使う`,
    more: 'その他の絵文字',
    pick: (what) => `${what}を選ぶ`,
    loading: '絵文字を読み込み中…',
    searchPlaceholder: '検索：トロフィー、パイ、ボール…',
    noMatch: (search) => `「${search}」の絵文字はありません`,
    tapToPick: '絵文字をタップして選びます。',
  },
  song: {
    youtubeVideo: 'YouTube動画',
    audioDownloading: 'YouTubeから音声を取得しています…',
    audioReady: '音声をダウンロードしました。パーティサーバーから再生されます。',
    audioFailed: (reason) => `${reason} うまくいくまでは、テレビの隅にあるYouTubeプレーヤーで再生されます。`,
    uploadDifferent: '別の曲をアップロード',
    upload: '曲をアップロード',
    formats: 'MP3、M4A、MP4、WAV、OGG。',
    linkPlaceholder: '…またはYouTubeのリンクを貼り付け',
    linkLabel: '曲のYouTubeリンク',
    useLink: 'リンクを使う',
  },
};
