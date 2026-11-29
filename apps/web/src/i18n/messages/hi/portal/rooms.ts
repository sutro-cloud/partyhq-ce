import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const rooms: Catalog['rooms'] = {
  title: 'आपके रूम',
  newRoom: 'नया रूम',
  finding: 'आपके रूम ढूँढे जा रहे हैं…',
  emptyTitle: 'अभी कोई रूम नहीं',
  emptyBody: 'एक रूम यानी एक पार्टी: उसके खिलाड़ी, टीमें, गेम और स्कोर। एक बनाइए, फिर सबको उसका नाम भेज दीजिए।',
  makeFirst: 'अपना पहला रूम बनाएँ',
  demoRoom: 'डेमो रूम आज़माएँ',
  makingDemo: 'डेमो तैयार हो रहा है…',
  demoHint: 'या डेमो रूम आज़माएँ: काल्पनिक खिलाड़ियों की तीन टीमें और खेलने के लिए तैयार दस गेम। हर PIN 1234 है।',
  madeOn: (date) => `${date} को बनाया`,
  manage: 'संभालें',
  guestsJoin: 'मेहमान {url} पर रूम {room} से जुड़ेंगे',
  gamesPlayed: (n) => `${n} खेले गए`,
  openTv: 'टीवी खोलें',
  openGameRoom: 'गेम रूम खोलें',
};
