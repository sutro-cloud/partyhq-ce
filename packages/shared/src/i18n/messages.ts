import { en } from './messages/en.ts';

/** The shape every language's shared messages implement; English is the source. */
export type SharedMessages = typeof en;
export type MessageKey = keyof SharedMessages;
type Params<K extends MessageKey> = SharedMessages[K] extends (params: infer P) => string ? P : undefined;

/** A message to show someone, not yet in any language: rendered at the edge, in the reader's language. */
export type Msg = { [K in MessageKey]: Params<K> extends undefined ? { key: K } : { key: K; params: Params<K> } }[MessageKey];

export function msg<K extends MessageKey>(key: K, ...params: Params<K> extends undefined ? [] : [Params<K>]): Msg {
  return (params.length ? { key, params: params[0] } : { key }) as Msg;
}

export function renderMessage(catalog: SharedMessages, message: Msg): string {
  const entry = catalog[message.key] as string | ((params: unknown) => string);
  return typeof entry === 'function' ? entry('params' in message ? message.params : undefined) : entry;
}

export const isMessageKey = (value: string): value is MessageKey => Object.hasOwn(en, value);

/** Validation messages in the shared schemas are message keys; zod's own wording reads as a generic invalid request. */
export function issueMessage(message: string | undefined): Msg {
  return message && isMessageKey(message) && typeof en[message] === 'string' ? ({ key: message } as Msg) : { key: 'invalidRequest' };
}
