import type { Catalog } from '../en/index.ts';

export const shell: Catalog['shell'] = {
  tabs: {
    home: 'होम',
    games: 'गेम',
    scores: 'स्कोर',
    host: 'होस्ट',
    logOut: 'लॉग आउट',
  },
  mainNav: 'मुख्य',
  logOutConfirm: {
    title: 'लॉग आउट करें?',
    body: 'वापस आने के लिए आपको अपना यूज़रनेम और पिन चाहिए होगा।',
    confirm: 'लॉग आउट',
  },
  hostNav: {
    label: 'होस्ट',
    remote: 'रिमोट',
    players: 'खिलाड़ी',
    teams: 'टीमें',
    games: 'गेम',
    settings: 'सेटिंग',
  },
  tv: {
    start: 'शो शुरू करने के लिए दबाएँ',
    startHint: 'एक बार दबाने से आवाज़ चालू हो जाती है और स्क्रीन भर जाती है',
    logOut: 'लॉग आउट',
  },
};
