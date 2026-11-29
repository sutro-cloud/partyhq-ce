import type { CheckpointRanking, GameType, PlayMode } from '@playgiving/shared';
import type { Catalog } from '../en/index.ts';

export const gameTypes: Catalog['gameTypes'] = {
  countdown: {
    label: 'काउंटडाउन',
    timeLabel: 'काउंटडाउन की लंबाई',
    summary: 'टाइमर उल्टा गिनता है और शून्य पर गेम ख़त्म हो जाता है। हर टीम के पूरा करते ही उसे दबाएँ।',
  },
  stopwatch: {
    label: 'स्टॉपवॉच',
    timeLabel: 'समय सीमा',
    summary: 'टाइमर शून्य से ऊपर गिनता है और समय सीमा पर गेम ख़त्म हो जाता है। हर टीम के पूरा करते ही उसे दबाएँ।',
  },
  guess: {
    label: 'शब्द पहचानो',
    timeLabel: 'हर टीम का समय',
    summary:
      'टीमें बारी-बारी खेलती हैं। हर टीम के लिए एक शब्द निकालें; वह टीवी पर दिखता है और जब तक वे पहचान न लें या समय न निकल जाए, उनकी स्टॉपवॉच चलती है। सबसे तेज़ पहचानने वाला जीतता है।',
  },
  roundrobin: {
    label: 'राउंड रॉबिन',
    timeLabel: 'हर मैच का समय',
    summary:
      'हर टीम बाकी हर टीम से खेलती है, दो-दो करके। हर मैच के विजेता को दबाएँ; सबसे ज़्यादा जीत वाली टीम पहला स्थान पाती है, और बराबरी होने पर जल्दी जीतने वाली आगे रहती है।',
  },
  hotpotato: {
    label: 'गरम आलू',
    timeLabel: 'म्यूज़िक ज़्यादा से ज़्यादा',
    summary:
      'सब खेलते हैं। गाना इतने समय तक के भीतर किसी भी पल रुक जाता है; जो बाहर हुआ उसे दबाएँ, फिर आगे बढ़ें। टीम तब बाहर होती है जब उसके सारे खिलाड़ी बाहर हो जाएँ, और आख़िर में बची टीम पहला स्थान पाती है।',
  },
  randomaction: {
    label: 'रैंडम ऐक्शन',
    timeLabel: 'समय',
    summary:
      'सब खेलते हैं। ऐक्शन दिखाएँ दबाने पर आपकी सूची का एक रैंडम ऐक्शन टीवी पर आता है; वही दोबारा भी आ सकता है। जो बाहर हुआ उसे दबाएँ; टीम तब बाहर होती है जब उसके सारे खिलाड़ी बाहर हो जाएँ, और आख़िर में बची टीम पहला स्थान पाती है।',
  },
} satisfies Record<GameType, { label: string; timeLabel: string; summary: string }>;

export const playModes: Catalog['playModes'] = {
  together: { label: 'सब एक साथ', summary: 'हर टीम एक ही घड़ी के सामने एक ही समय पर खेलती है।' },
  turns: { label: 'एक-एक करके', summary: 'टीमें बारी-बारी खेलती हैं, हर एक की अपनी घड़ी के साथ। हर बारी रिमोट से शुरू करें।' },
} satisfies Record<PlayMode, { label: string; summary: string }>;

export const rankings: Catalog['rankings'] = {
  'first-wins': { label: 'जो पहले पूरा करे वह जीते', summary: 'पूरा करने वाली पहली टीम पहले स्थान पर, उसके बाद वाली दूसरे पर, और इसी तरह आगे।' },
  'first-loses': {
    label: 'जो पहले पूरा करे वह हारे',
    summary: 'पूरा करने वाली (या बाहर होने वाली) पहली टीम आख़िरी स्थान पर रहती है; अंत तक चलती रहने वाली टीमें पहला स्थान बाँटती हैं।',
  },
} satisfies Record<CheckpointRanking, { label: string; summary: string }>;
