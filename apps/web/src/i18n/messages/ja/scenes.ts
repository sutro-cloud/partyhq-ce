import type { Catalog } from '../en/index.ts';

/** The TV animations a game can play, by name and one line about them. */
export const scenes: Catalog['scenes'] = {
  race: { label: 'ターキーダッシュ', blurb: 'みんなでゴールめがけて全力疾走。' },
  hop: { label: 'ふわふわ遊具', blurb: 'ずっとジャンプの大騒ぎ。' },
  toss: { label: 'パイ投げ', blurb: 'パイが的めがけて飛んでいきます。' },
  think: { label: 'ひらめきバトル', blurb: 'クイズ、ジェスチャー、パズルに考える帽子で挑戦。' },
  relay: { label: 'リレーダッシュ', blurb: '1人ずつ荷物を運んで、次のチームメイトにタッチ。' },
  balance: { label: 'そっと運ぼう', blurb: 'ペアでぐらぐらのボールをひもに沿ってカップまで運びます。' },
  blow: { label: 'ふーふー大作戦', blurb: 'ほっぺをふくらませて、大きな息でメモを吹き飛ばせ。' },
  dance: { label: 'ダンスフロア', blurb: 'ミラーボールの下で踊ると、付箋が飛んでいきます。' },
  flip: { label: 'フリップ大騒ぎ', blurb: 'カップやボトルがくるくる回って、ピタッと着地。' },
  build: { label: 'つみあげよう', blurb: 'カップとブロックをぐらぐらのタワーに積み上げます。' },
  spotlight: { label: 'スポットライト', blurb: 'ステージには1人。チームは応援したり、ブーイングしたり、ヒントを出したり。' },
};
