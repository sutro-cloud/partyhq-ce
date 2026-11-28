import type { Catalog } from '../en/index.ts';

/** The host's Teams page: columns, drag and drop, and the team form. */
export const teams: Catalog['teams'] = {
  needMoreTeams: (players: number, teams: number, max: number) => `${players}人をシャッフルするには${teams}チーム以上必要です。1チームは最大${max}人です。`,
  shuffleConfirm: {
    title: 'チームをシャッフルしますか？',
    body: '全員がランダムなチームに移り、人数は均等になります。今のチーム分けは失われます。',
    confirm: 'シャッフル',
  },
  title: 'チーム',
  addTeam: 'チーム',
  shuffle: '均等にシャッフル',
  emptyTitle: 'チームはまだありません',
  emptyBody: 'チームをいくつか作って、プレイヤーをドラッグするかシャッフルしましょう。',
  unassigned: '未割り当て',
  dropHere: 'ここにプレイヤーをドロップ',
  noTeam: 'チームなし',
  moveToTeam: (player) => `${player}をチームに移動`,
  editTeam: (team) => `${team}を編集`,
  editSheetTitle: 'チームを編集',
  newSheetTitle: '新しいチーム',
  nameFallback: 'チーム名',
  teamName: 'チーム名',
  teamNamePlaceholder: 'グレイビー号',
  color: '色',
  colorSwatch: (hex) => `色 ${hex}`,
  mascot: 'マスコット',
  customMascot: 'マスコットの絵文字を自分で選ぶ',
  saveTeam: 'チームを保存',
  createTeam: 'チームを作成',
  deleteTeam: 'チームを削除',
};
