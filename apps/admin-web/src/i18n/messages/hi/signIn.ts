import type { Catalog } from '../en/index.ts';

export const signIn: Catalog['signIn'] = {
  problems: {
    notAllowed: 'यह Google अकाउंट इस साइट की मेहमान सूची में नहीं है। इसे चलाने वाले से अपना ईमेल जुड़वाने को कहें।',
    cancelled: 'साइन इन रद्द हो गया। एक बार और कोशिश करें।',
    failed: 'Google साइन इन पूरा नहीं हुआ। कृपया फिर कोशिश करें।',
    unconfigured: 'इस सर्वर पर Google साइन इन अभी सेट नहीं है।',
  },
  nothingSetUp: 'इस सर्वर पर साइन इन का कोई तरीका अभी सेट नहीं है। docs/google-oauth.md देखें।',
  heading: 'अपनी पार्टी ख़ुद चलाएँ',
  intro: 'एक रूम बनाइए, सबको फ़ोन पर बुलाइए, और टीवी से पूरा शो चलाइए।',
  signIn: 'साइन इन',
  createAccount: 'अकाउंट बनाएँ',
  email: 'ईमेल',
  password: 'पासवर्ड',
  passwordHint: 'कम से कम 8 अक्षर।',
  or: 'या',
  withGoogle: 'Google से साइन इन करें',
};
