import type { Language } from './languages.ts';
import type { SharedMessages } from './messages.ts';
import { es } from './messages/es.ts';
import { de } from './messages/de.ts';
import { fr } from './messages/fr.ts';
import { pt } from './messages/pt.ts';
import { ja } from './messages/ja.ts';
import { zh } from './messages/zh.ts';
import { hi } from './messages/hi.ts';
import { ar } from './messages/ar.ts';
import { ru } from './messages/ru.ts';
import { en } from './messages/en.ts';

/** Every language's shared messages, for the servers. Browsers load only their own language, from `@playgiving/shared/messages/<language>`. */
export const SHARED_MESSAGES: Record<Language, SharedMessages> = { en, es, de, fr, pt, ja, zh, hi, ar, ru };
