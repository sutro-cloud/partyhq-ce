import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const room: Catalog['room'] = {
  startParty: 'पार्टी शुरू करें',
  openWithHost: 'हर बटन {host} के रूप में साइन इन किया हुआ नया टैब खोलता है। किसी दूसरे डिवाइस पर {url} खोलें और रूम {room}, यूज़रनेम {username} और अपने पिन से साइन इन करें।',
  openWithoutHost: 'हर बटन होस्ट के रूप में साइन इन किया हुआ नया टैब खोलता है। किसी दूसरे डिवाइस पर {url} खोलें और रूम {room} और अपने पिन से साइन इन करें।',
  guestsOpen: 'मेहमान {url} खोलकर रूम {room} डालें।',
  copyInvite: 'न्योता कॉपी करें',
  copied: 'कॉपी हो गया!',
  invite: (url, room) => `पार्टी में आइए ${url} पर: रूम ${room}`,
  renameHint: 'मेहमान जुड़ने के लिए यही डालते हैं। नाम बदलने से कोई साइन आउट नहीं होता, पर उन्हें नया नाम बता दें।',
  newPin: 'होस्ट का नया पिन',
  newPinHint: 'इसे बदलने पर होस्ट हर फ़ोन और टीवी पर साइन आउट हो जाएगा।',
  pinPlaceholder: '4 से 6 अंक',
  pinChanged: 'पिन बदल गया।',
  deleteTitle: 'यह रूम डिलीट करें',
  deleteBody: 'इसके खिलाड़ी, टीमें, गेम, स्कोर, फ़ोटो और अवतार हमेशा के लिए चले जाएँगे, और इसमें मौजूद सब लोग साइन आउट हो जाएँगे।',
  deleteRoom: 'रूम डिलीट करें',
  confirmDelete: (name) => `${name} डिलीट करें?`,
  cannotUndo: 'इसे वापस नहीं किया जा सकता।',
};
