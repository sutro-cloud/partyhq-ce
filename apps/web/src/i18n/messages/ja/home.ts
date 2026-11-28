import type { Catalog } from '../en/index.ts';

/** Owned by the home screens. Keys are named for what the text is for, not for its wording. */
export const home: Catalog['home'] = {
  live: 'ライブ',
  offline: 'オフライン',
  reconnecting: '再接続中',
  editCharacter: 'キャラクターを編集',
  characterTitle: 'あなたのキャラクター',
  makeCharacter: 'キャラクターを作る',
  noTeamYet: 'まだチームなし',
  knockedOut: (game) => `${game}で脱落しました`,
  playingNow: (game) => `${game}の出番です！`,
  sittingOut: (game) => `${game}はお休み`,
  standing: (place, points) => `${place} · ${points}`,
  standings: '順位',
  noTeamsTitle: 'チームはまだありません',
  noTeamsBody: 'ホストがチームを決めているところです。',
  happeningNow: 'いまの様子',
  myTeam: '自分のチーム',
  mySettings: '自分の設定',
  you: 'あなた',
};
