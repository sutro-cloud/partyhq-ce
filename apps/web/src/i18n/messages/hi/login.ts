import type { Catalog } from '../en/index.ts';

export const login: Catalog['login'] = {
  whichRoom: 'कौन-सा रूम?',
  room: 'रूम',
  roomHint: 'होस्ट से रूम का नाम पूछें।',
  changeRoom: 'रूम बदलें',
  findingRoom: 'रूम ढूँढ रहे हैं…',
  whoIsPlaying: 'कौन खेल रहा है?',
  pickYourName: 'अपना नाम चुनें',
  username: 'यूज़रनेम',
  pin: 'पिन',
  askHostPin: 'अपना पिन होस्ट से पूछें',
  askHostUsernameAndPin: 'अपना यूज़रनेम और पिन होस्ट से पूछें',
  checking: 'जाँच हो रही है…',
  letsPlay: 'चलो खेलें!',
  sameName: (name, username) => `${name} (${username})`,
  adminPortal: 'पार्टी कर रहे हैं? एडमिन पोर्टल खोलें',
  launch: {
    opening: 'आपका रूम खुल रहा है…',
    missingPass: 'इस लिंक में पास नहीं है। एडमिन पोर्टल से रूम दोबारा खोलें।',
    useLoginInstead: 'इसकी जगह पिन से लॉग इन करें',
  },
};
