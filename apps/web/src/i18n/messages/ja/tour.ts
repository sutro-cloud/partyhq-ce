import type { Catalog } from '../en/index.ts';

/** Owned by the tour screens. Keys are named for what the text is for, not for its wording. */
export const tour: Catalog['tour'] = {
  heading: 'スマホで一緒に遊ぼう',
  phoneFrameTitle: 'ゲストのスマホで見るアプリ',
  steps: {
    join: {
      title: 'パーティに参加',
      caption: (info) =>
        `${info.address ? `スマホで${info.address}を開き` : 'スマホでゲームを開き'}、ルーム名${info.room ? `（${info.room}）` : ''}を入力して、${info.pickName ? '自分の名前を選び' : 'ユーザー名を入れて'}PINを入力します。`,
    },
    react: {
      title: 'テレビでリアクション',
      caption: 'ホームで顔をタップすると、あなたのキャラクターがテレビにぴょんと登場。先に言葉を入力しておくと、キャラクターがそれを叫びます。',
    },
    games: {
      title: 'ゲームをチェック',
      caption: 'ゲームタブには全ゲームが並んでいます。出場メンバー、遊び方、説明の動画もここで見られます。',
    },
    scores: {
      title: 'スコアを追いかけよう',
      caption: 'スコアでは各チームのポイントと首位がわかり、ゲームが終わるたびに更新されます。',
    },
    celebrate: {
      title: 'スーパーお祝いを作ろう',
      caption: '場面を書いて、1人か2人のキャラクターを選ぶと、AIが主演の短い動画を作ります。できたらテレビに送ろう。',
    },
  },
  shout: {
    forTeam: (team) => `${team}、がんばれ！`,
    noTeam: '最高のパーティ！',
  },
  examples: {
    solo: { label: '1人', prompt: 'アレハンドラがパンプキンパイの上で踊っている' },
    duo: { label: '2人', prompt: 'ダリオが、ボトルフリップに勝ったジョナサンをあおっている' },
  },
  exampleVideoLabel: (prompt) => `スーパーお祝いの例：${prompt}`,
  phone: {
    lookAtTv: 'テレビを見てね',
    lookAtTvHint: 'このアプリの使い方を、1タップずつ見せています。',
  },
};
