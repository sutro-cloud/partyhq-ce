import { AI_MODEL_DEFAULTS, AiModels, type AiFeatures, type AiProvider } from '@playgiving/shared';
import { accounts, rooms, type Db } from '@playgiving/db';
import { eq } from 'drizzle-orm';
import { openAiLogoDrawer, openAiProvider, type DrawLogo, type GenerateAvatar } from './avatar/providers.ts';
import { openAiSpeaker, speechVoice, SPEECH_VOICE, type Speaker } from './media/speech.ts';
import type { Secrets } from './secrets.ts';
import { omniMaker, type VideoMaker } from './superCelebrations/omni.ts';
import { openAiTranslator, type Translate } from './translation/translator.ts';

export type AiKeys = Record<AiProvider, string | null>;
export type AccountAi = { keys: AiKeys; models: AiModels };

/** What a room's AI features call. Each is null when the room's owner has no key for it. */
export type AiClients = {
  generateAvatar: GenerateAvatar | null;
  drawLogo: DrawLogo | null;
  speaker: Speaker | null;
  /** The voice the room's clips are named by, even with speech off, so clips already made still play. */
  voice: string;
  translate: Translate | null;
  makeVideo: VideoMaker | null;
};

/** Turns an account's keys and models into clients; tests pass fakes. */
export type MakeAi = (ai: AccountAi) => AiClients;

/** OpenAI draws, speaks, and translates; Gemini only films. */
export const realAi: MakeAi = ({ keys: { openai, gemini }, models }) => ({
  generateAvatar: openai ? openAiProvider({ apiKey: openai, model: models.image }) : null,
  drawLogo: openai ? openAiLogoDrawer({ apiKey: openai, model: models.image }) : null,
  speaker: openai ? { voice: speechVoice(models.speech), speak: openAiSpeaker({ apiKey: openai, model: models.speech, voice: SPEECH_VOICE }) } : null,
  voice: speechVoice(models.speech),
  translate: openai ? openAiTranslator({ apiKey: openai, model: models.translation }) : null,
  makeVideo: gemini ? omniMaker({ apiKey: gemini, model: models.video }) : null,
});

export const aiFeaturesOf = (clients: AiClients): AiFeatures => ({
  avatars: clients.generateAvatar !== null,
  translations: clients.translate !== null,
  voices: clients.speaker !== null,
  videos: clients.makeVideo !== null,
});

const NO_KEYS: AccountAi = { keys: { openai: null, gemini: null }, models: { ...AI_MODEL_DEFAULTS } };

/** An account's keys, opened, and its models over the defaults. A key that no longer opens counts as missing. */
export function accountAi(db: Db, secrets: Secrets, accountId: string | null): AccountAi {
  const row = accountId ? db.select().from(accounts).where(eq(accounts.id, accountId)).get() : undefined;
  if (!row) return NO_KEYS;
  const open = (sealed: string | null) => (sealed ? secrets.open(sealed) : null);
  return {
    keys: { openai: open(row.openaiApiKey), gemini: open(row.geminiApiKey) },
    models: AiModels.catch({ ...AI_MODEL_DEFAULTS }).parse({ ...AI_MODEL_DEFAULTS, ...row.aiModels }),
  };
}

/** A room's clients come from the account that owns it; a room without an owner has no AI. */
export function roomAi(db: Db, secrets: Secrets, makeAi: MakeAi): (roomId: string) => AiClients {
  return (roomId) => {
    const owner = db.select({ id: rooms.ownerAccountId }).from(rooms).where(eq(rooms.id, roomId)).get()?.id ?? null;
    return makeAi(accountAi(db, secrets, owner));
  };
}
