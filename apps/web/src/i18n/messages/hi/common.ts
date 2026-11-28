import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('hi');

export const common: Catalog['common'] = {
  host: 'होस्ट',
  jumpTo: 'यहाँ जाएँ',
  appName: 'PlayGiving',
  save: 'सेव करें',
  saving: 'सेव हो रहा है…',
  cancel: 'रद्द करें',
  close: 'बंद करें',
  delete: 'डिलीट करें',
  done: 'हो गया',
  edit: 'बदलें',
  back: 'पीछे',
  next: 'आगे',
  tryAgain: 'फिर कोशिश करें',
  loading: 'लोड हो रहा है…',
  tuningIn: 'जुड़ रहे हैं…',
  yes: 'हाँ',
  no: 'नहीं',
  on: 'चालू',
  off: 'बंद',
  backToLobby: 'लॉबी में वापस',
  ordinal: (n) => `स्थान ${n}`,
  points: (n) => plural(n, { one: '# अंक', other: '# अंक' }),
  duration: (seconds) => {
    if (seconds < 60) return `${seconds} सेकंड`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes} मिनट ${rest} सेकंड` : `${minutes} मिनट`;
  },
  players: (n) => plural(n, { one: '# खिलाड़ी', other: '# खिलाड़ी' }),
  teams: (n) => plural(n, { one: '# टीम', other: '# टीमें' }),
  games: (n) => plural(n, { one: '# गेम', other: '# गेम' }),
  language: {
    label: 'भाषा',
    followRoom: (name) => `रूम की भाषा (${name})`,
  },
  errors: {
    unreachable: 'पार्टी सर्वर तक नहीं पहुँच पा रहे। Wi-Fi जाँचें।',
    generic: 'कुछ गड़बड़ हो गई।',
    status: (status) => `कुछ गड़बड़ हो गई (${status})।`,
    contractDrift: 'सर्वर से अनपेक्षित जवाब आया। पेज दोबारा लोड करें।',
  },
};
