import { admin } from './en/admin.ts';
import { core } from './en/core.ts';

/**
 * Everything the servers (and the shared validation) can say to a person: errors, refusals, and validation messages.
 * English is the source: every other language implements this same shape, so a missing message fails the typecheck.
 * A message with details is a function of plain values, so it can travel as `{ key, params }` and be rendered in the
 * reader's language at the edge.
 */
export const en = { ...core, ...admin };
