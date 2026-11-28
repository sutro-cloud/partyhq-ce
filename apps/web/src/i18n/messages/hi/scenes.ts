import type { SceneKey } from '@playgiving/shared';
import type { Catalog } from '../en/index.ts';

export const scenes: Catalog['scenes'] = {
  race: { label: 'मुर्गा दौड़', blurb: 'सब फ़िनिश लाइन की ओर सरपट भागते हैं।' },
  hop: { label: 'उछल-कूद घर', blurb: 'लगातार उछल-कूद की धमाचौकड़ी।' },
  toss: { label: 'लड्डू निशाना', blurb: 'लड्डू निशाने की ओर उड़ते हैं।' },
  think: { label: 'दिमाग़ी कसरत', blurb: 'क्विज़, डम शराज़ और पहेलियों के लिए सोचने वाली टोपी पहन लीजिए।' },
  relay: { label: 'रिले दौड़', blurb: 'एक-एक धावक सामान लेकर दौड़ता है और अगले साथी को छूकर आगे बढ़ाता है।' },
  balance: { label: 'स्थिर हाथ', blurb: 'जोड़ियाँ डगमग गेंद को धागे के सहारे कप तक पहुँचाती हैं।' },
  blow: { label: 'फूँक मारो', blurb: 'फूले गाल, तेज़ फूँकें और उड़ते हुए पर्चे।' },
  dance: { label: 'डांस फ़्लोर', blurb: 'डिस्को लाइटें और ठुमके, और स्टिकी नोट उड़ते हुए।' },
  flip: { label: 'पलटी का धमाल', blurb: 'कप और बोतलें हवा में घूमकर सीधी आ खड़ी होती हैं।' },
  build: { label: 'बनाओ इसे', blurb: 'कप और ब्लॉक एक डगमग मीनार में जमते हैं।' },
  spotlight: { label: 'स्पॉटलाइट', blurb: 'मंच पर एक कलाकार, और टीम तालियाँ बजाती, हूट करती और इशारे देती है।' },
} satisfies Record<SceneKey, { label: string; blurb: string }>;
