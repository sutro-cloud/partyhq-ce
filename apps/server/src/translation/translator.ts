import { LANGUAGE_INFO, type Language } from '@playgiving/shared';

/** `keep` lists the game's own words and actions: players say them aloud, so they stay as written wherever they appear. */
export type TranslationRequest = { from: Language; to: readonly Language[]; fields: Record<string, string>; keep?: readonly string[] };
/** Each requested language's version of every field. */
export type Translated = Partial<Record<Language, Record<string, string>>>;
export type Translate = (request: TranslationRequest) => Promise<Translated>;

const INSTRUCTIONS = [
  'You translate the text of a party game app for families and friends: game names, rules, a party title, a prize, and a short welcome message.',
  'Translate every field into every requested language. Keep the meaning, the playful tone, and the length about the same.',
  'Keep line breaks, emoji, numbers, and the names of people and teams exactly as they are.',
  "When the request lists words to keep, they are the game's own words and actions that players say aloud: keep each exactly as written wherever it appears. Words in quotes that players shout together stay as written too. Words in capitals only for emphasis are translated, keeping the emphasis.",
  'Write the way a host would speak to guests in that language, not a literal translation.',
].join(' ');

/** A JSON schema the model must fill: one object per language, one string per field. */
function schema(to: readonly Language[], fields: readonly string[]) {
  const strings = {
    type: 'object',
    additionalProperties: false,
    required: [...fields],
    properties: Object.fromEntries(fields.map((f) => [f, { type: 'string' }])),
  };
  return { type: 'object', additionalProperties: false, required: [...to], properties: Object.fromEntries(to.map((language) => [language, strings])) };
}

/** Translates with OpenAI's chat completions and structured output. */
export function openAiTranslator({ apiKey, model }: { apiKey: string; model: string }): Translate {
  return async ({ from, to, fields, keep = [] }) => {
    const names = Object.keys(fields);
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: INSTRUCTIONS },
          {
            role: 'user',
            content: `From ${LANGUAGE_INFO[from].english} into: ${to.map((l) => `${l} (${LANGUAGE_INFO[l].english})`).join(', ')}.${keep.length ? `\nKeep exactly as written: ${JSON.stringify(keep)}` : ''}\n\n${JSON.stringify(fields)}`,
          },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'translations', strict: true, schema: schema(to, names) } },
      }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) throw new Error(`OpenAI translation failed (${response.status})`);
    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new Error('OpenAI sent no translation.');
    return JSON.parse(content) as Translated;
  };
}

/**
 * Every field in every language, checked: empty fields stay empty without asking the model, and an answer missing a
 * language or a field throws rather than saving half a translation.
 */
export async function translateFields<F extends string>(
  translate: Translate,
  from: Language,
  to: readonly Language[],
  fields: Record<F, string>,
  keep: readonly string[] = [],
): Promise<Partial<Record<Language, Record<F, string>>>> {
  const filled = Object.fromEntries(Object.entries<string>(fields).filter(([, text]) => text.trim() !== ''));
  const answer = Object.keys(filled).length > 0 ? await translate({ from, to, fields: filled, ...(keep.length > 0 && { keep: [...new Set(keep)] }) }) : {};
  return Object.fromEntries(
    to.map((language) => {
      const got = answer[language] ?? {};
      if (Object.keys(filled).some((field) => typeof got[field] !== 'string' || got[field]!.trim() === ''))
        throw new Error('The translation came back incomplete.');
      return [language, Object.fromEntries(Object.keys(fields).map((field) => [field, field in filled ? got[field]! : '']))];
    }),
  );
}
