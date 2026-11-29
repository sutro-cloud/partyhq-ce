import type { Catalog } from '../en/index.ts';

/** How each kind of game is named and explained: the host's editor, the game facts on screens, the remote. */
export const gameTypes: Catalog['gameTypes'] = {
  countdown: {
    label: 'カウントダウン',
    timeLabel: 'カウントダウンの長さ',
    summary: 'タイマーが減っていき、ゼロでゲーム終了です。終わったチームをそれぞれタップします。',
  },
  stopwatch: {
    label: 'ストップウォッチ',
    timeLabel: '制限時間',
    summary: 'タイマーがゼロから増えていき、制限時間でゲーム終了です。終わったチームをそれぞれタップします。',
  },
  guess: {
    label: '言葉当て',
    timeLabel: '1チームの時間',
    summary:
      'チームが順番に挑戦します。各チームに言葉を引くとテレビに表示され、当てるか時間切れになるまでストップウォッチが進みます。いちばん早く当てたチームの勝ちです。',
  },
  roundrobin: {
    label: '総当たり戦',
    timeLabel: '1試合の時間',
    summary:
      'すべてのチームが、ほかのすべてのチームと2チームずつ対戦します。各試合の勝者をタップして、勝ち数がいちばん多いチームが1位。同じ勝ち数なら、勝ち方が速いほうが上位です。',
  },
  hotpotato: {
    label: 'ホットポテト',
    timeLabel: '音楽が流れる最大時間',
    summary:
      'みんなで遊びます。曲はこの長さまでのランダムなタイミングで止まります。脱落した人をタップして、再開しましょう。チームは全員が脱落すると脱落で、最後まで残ったチームが1位です。',
  },
  randomaction: {
    label: 'ランダムアクション',
    timeLabel: '時間',
    summary:
      'みんなで遊びます。「アクションを出す」をタップすると、リストからランダムなアクションがテレビに出ます。同じものがまた出ることもあります。脱落した人をタップして、チームは全員が脱落すると脱落。最後まで残ったチームが1位です。',
  },
};

export const playModes: Catalog['playModes'] = {
  together: { label: '同時に', summary: 'すべてのチームが同時に、ひとつの時計で遊びます。' },
  turns: { label: '1チームずつ', summary: 'チームが順番に、それぞれの時計で遊びます。ターンの開始はリモコンから。' },
};

export const rankings: Catalog['rankings'] = {
  'first-wins': { label: '最初に終えたチームが勝ち', summary: '最初に終えたチームが1位、次が2位、と続きます。' },
  'first-loses': { label: '最初に終えたチームが負け', summary: '最初に終えた（または脱落した）チームが最下位。最後まで残ったチームが1位を分け合います。' },
};
