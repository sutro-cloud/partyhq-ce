import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: 'पार्टी में आपका स्वागत है!',
  intro: 'अभी इस ऐप को कोई नहीं चला रहा। इसका एडमिन सेट करें: आप रूम बनाएँगे, पार्टियाँ होस्ट करेंगे और AI कुंजियाँ संभालेंगे।',
  step: (n, of) => `चरण ${n} / ${of}`,
  youTitle: 'आप कौन हैं?',
  youBody:
    'आप अपने बनाए हर रूम में होस्ट हैं, इसलिए आप भी खेलते हैं। मेहमानों को टीवी पर आपका डिस्प्ले नाम दिखता है। आप यहाँ, और फ़ोन या टीवी पर गेम में, अपने यूज़रनेम से साइन इन करते हैं।',
  usernameHint: 'सिर्फ़ आपका, और बाद में बदला नहीं जा सकता।',
  confirmPassword: 'पासवर्ड दोबारा',
  passwordsDiffer: 'दोनों पासवर्ड मेल नहीं खाते।',
  next: 'आगे',
  back: 'पीछे',
  keysTitle: 'AI कुंजियाँ',
  keysBody: 'ये AI फ़ीचर चालू करती हैं। दोनों वैकल्पिक हैं, और आप कभी भी AI कुंजियाँ में इन्हें जोड़ या बदल सकते हैं।',
  finishing: 'मेज़ सजा रहे हैं…',
  finish: 'सेटअप पूरा करें',
  skipKeys: 'कुंजियों के बिना पूरा करें',
};
