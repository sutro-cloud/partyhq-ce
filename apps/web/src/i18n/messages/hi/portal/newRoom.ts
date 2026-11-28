import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const newRoom: Catalog['newRoom'] = {
  title: 'नया रूम',
  nameHint: 'मेहमान जुड़ने के लिए यही डालेंगे। अक्षर, अंक, बिंदु और डैश चलेंगे।',
  checking: 'जाँच हो रही है…',
  nameFree: (name) => `${name} खाली है`,
  suggestName: 'नाम सुझाएँ',
  youTitle: 'रूम में आप',
  youBody: 'आप होस्ट हैं। अपने फ़ोन या टीवी से रूम का नाम, अपना यूज़रनेम और इस रूम का पिन डालकर साइन इन करें।',
  usernameHint: 'हर रूम में यही रहेगा',
  pin: 'पिन',
  pinHint: '4 से 6 अंक',
  makingRoom: 'दस्तरख़्वान सज रहा है…',
  makeRoom: 'रूम बनाएँ',
};
