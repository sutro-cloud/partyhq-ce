import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('hi');

export const avatar: Catalog['avatar'] = {
  photo: 'फ़ोटो',
  avatar: 'अवतार',
  drawing: 'बन रहा है…',
  retakePhoto: 'फ़ोटो दोबारा लें या बदलें',
  takePhoto: 'फ़ोटो लें या अपलोड करें',
  photoHint: 'साफ़ और रोशनी वाला चेहरा सबसे अच्छा रहता है।',
  fixLabel: 'कुछ ठीक करवाना है? (ज़रूरी नहीं)',
  fixHint: 'यह सिर्फ़ इस बार की ड्रॉइंग के लिए AI को बताया जाता है।',
  fixPlaceholder: 'उसकी आँखें हरी हैं',
  drawingAvatar: 'अवतार बन रहा है…',
  redraw: 'AI से अवतार दोबारा बनवाएँ',
  generate: 'AI से अवतार बनवाएँ',
  aiOffHost: 'AI अवतार बंद हैं। .env में OPENAI_API_KEY या GEMINI_API_KEY जोड़ें और सर्वर रीस्टार्ट करें। नीचे से आप तैयार अवतार अपलोड कर सकते हैं।',
  aiOffPlayer: 'AI आर्टिस्ट आज रात छुट्टी पर है। नीचे से आप अपना किरदार बनाने के लिए कोई तस्वीर अपलोड कर सकते हैं।',
  needPhotoHost: 'पहले फ़ोटो अपलोड करें, फिर AI उसे कार्टून बना देगा।',
  needPhotoPlayer: 'पहले एक सेल्फ़ी खींचिए, फिर AI आपको कार्टून बना देगा।',
  failed: (reason) => `अवतार नहीं बन पाया: ${reason}`,
  useStyleForEveryone: 'यही स्टाइल सबके लिए रखें',
  everyoneCopiesStyle: 'अब सब इसी स्टाइल में बनेंगे',
  uploadFinished: 'तैयार अवतार अपलोड करें',
  uploadFinishedHint: 'AI को छोड़िए और अपनी इमेज इस्तेमाल करें।',
  reactionFaces: 'रिएक्शन वाले चेहरे',
  facesCount: (done, total) => `${total} में से ${done}`,
  drawMissing: (count) => plural(count, { one: '# बाकी चेहरा बनाएँ', other: '# बाकी चेहरे बनाएँ' }),
  drawingFaces: 'बन रहे हैं… चेहरे पूरे होते ही दिखेंगे',
};
