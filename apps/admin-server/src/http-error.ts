import { DEFAULT_LANGUAGE, Language, matchLanguage, renderMessage, type Msg } from '@playgiving/shared';
import { SHARED_MESSAGES } from '@playgiving/shared/i18n/all';
import type { FastifyRequest } from 'fastify';

/** A refusal to send back: its message is rendered in the reader's language when it is sent. */
export class HttpError extends Error {
  readonly status: number;
  readonly msg: Msg;

  constructor(status: number, message: Msg) {
    super(message.key);
    this.status = status;
    this.msg = message;
  }
}

/** The language a request reads in: the one the site says it shows, else the browser's, else English. */
export function requestLanguage(req: FastifyRequest): Language {
  const said = Language.safeParse(req.headers['x-language']);
  if (said.success) return said.data;
  const accepted = req.headers['accept-language'];
  return (accepted && matchLanguage(accepted.split(','))) || DEFAULT_LANGUAGE;
}

export const renderFor = (req: FastifyRequest, message: Msg): string => renderMessage(SHARED_MESSAGES[requestLanguage(req)], message);
