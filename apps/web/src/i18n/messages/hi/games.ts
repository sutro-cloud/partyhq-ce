import type { Catalog } from '../en/index.ts';

export const games: Catalog['games'] = {
  title: 'गेम',
  noneTitle: 'अभी कोई गेम नहीं',
  noneBody: 'होस्ट ने अभी कोई मिनी गेम नहीं जोड़ा है।',
  filterAll: (count) => `सभी गेम (${count})`,
  filterMine: (count) => `मेरे गेम (${count})`,
  notInAnyTitle: 'आप अभी किसी गेम में नहीं हैं',
  notInAnyBody: 'हर गेम में कौन खेलेगा, यह होस्ट चुनता है। बाद में देखिए, या सारे गेम देख लीजिए।',
  hasVideo: 'वीडियो है',
  hasMusic: 'म्यूज़िक है',
  youPlay: 'आप खेलते हैं',
  played: 'खेला जा चुका',
  notFoundTitle: 'गेम नहीं मिला',
  backToGames: 'गेम पर वापस जाएँ',
  allGames: 'सभी गेम',
  hostWillExplain: 'इसे होस्ट समझाएगा!',
  whoIsPlaying: 'कौन खेल रहा है',
  howItWent: 'कैसा रहा',
};
