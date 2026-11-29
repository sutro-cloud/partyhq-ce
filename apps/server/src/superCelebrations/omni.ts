import { SUPER_CELEBRATION_SECONDS } from '@playgiving/shared';
import { z } from 'zod';
import type { Image } from '../avatar/providers.ts';

/** What to film, and the characters (as still pictures) who must appear in it. */
export type VideoRequest = { prompt: string; references: Image[] };

/**
 * A video AI that works in two steps, so a restarted server can pick up a job it already paid for:
 * `submit` hands the request over and returns the job's id, and `collect` waits for that job and
 * returns the finished MP4.
 */
export type VideoMaker = { submit: (request: VideoRequest) => Promise<string>; collect: (job: string) => Promise<Buffer> };

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
/** Past this, a job is given up. Busy times can take several minutes. */
const MAX_WAIT_MS = 12 * 60_000;
const POLL_EVERY_MS = 8_000;
/** A few failed polls in a row (a network blip) are retried; more than this fails the job. */
const POLL_RETRIES = 5;

const ErrorBody = z.object({ error: z.object({ message: z.string(), code: z.unknown().optional(), status: z.unknown().optional() }) });
const Content = z.object({ type: z.string(), data: z.string().optional(), uri: z.string().optional() });
const Interaction = z.object({
  id: z.string(),
  status: z.string(),
  error: z.object({ message: z.string().optional(), code: z.unknown().optional() }).optional(),
  /** A failed interaction lists its reasons here (not in `error`), such as `{ code: 'INVALID_ARGUMENT', message }`. */
  errors: z.array(z.object({ message: z.string().optional(), code: z.unknown().optional() })).optional(),
  steps: z.array(z.object({ type: z.string(), content: z.array(Content).optional() })).optional(),
});

/** Why a video wasn't made. `blocked` means Google's safety filters refused it, so retrying it unchanged won't help. */
export class VideoFailure extends Error {
  constructor(
    message: string,
    readonly blocked = false,
  ) {
    super(message);
  }
}

/** What the player reads when Google's filters refuse a video: the description or the cast has to change. */
export const BLOCKED_MESSAGE = "Google's safety filters didn't allow this video. Change the description (or who's in it) and try again.";

/**
 * Whether Google's answer is a content block: an error code of `content_blocked`, or a message about its filters or
 * policy ("Input blocked: This request was blocked by Gemini's filters", "filtered out because it violated…").
 */
function isBlock(code: unknown, message: string | undefined): boolean {
  return (typeof code === 'string' && /block|safety|filter/i.test(code)) || /\bblocked\b|filtered|safety|prohibited|violat|policy/i.test(message ?? '');
}

/** Google's reasons end with a note about billing that means nothing to a player. */
const withoutBilling = (message: string) => message.replace(/\s*You will only be charged[^.]*\./i, '').trim();

async function failure(what: string, response: Response): Promise<VideoFailure> {
  const text = await response.text().catch(() => '');
  let detail = text.slice(0, 200) || response.statusText;
  let code: unknown;
  try {
    const { error } = ErrorBody.parse(JSON.parse(text));
    detail = error.message;
    code = error.code ?? error.status;
  } catch {
    // Not Google's JSON error shape; the raw text is the best detail available.
  }
  if (isBlock(code, detail)) return new VideoFailure(BLOCKED_MESSAGE, true);
  return new VideoFailure(`${what} (${response.status}): ${detail}`);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Gemini Omni Flash through the Interactions API, with an AI Studio key. Each request runs in the
 * background on Google's side (`background: true`), and its interaction id is what `collect` polls.
 */
export function omniMaker({ apiKey, model, pollEveryMs = POLL_EVERY_MS }: { apiKey: string; model: string; pollEveryMs?: number }): VideoMaker {
  const headers = { 'x-goog-api-key': apiKey, 'content-type': 'application/json' };

  const submit = async ({ prompt, references }: VideoRequest): Promise<string> => {
    const response = await fetch(`${BASE_URL}/interactions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        input: [...references.map((image) => ({ type: 'image', data: image.bytes.toString('base64'), mime_type: image.mime })), { type: 'text', text: prompt }],
        generation_config: { video_config: { task: 'reference_to_video' } },
        response_format: { type: 'video', aspect_ratio: '16:9', resolution: '720p', duration: `${SUPER_CELEBRATION_SECONDS}s` },
        background: true,
        store: true,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw await failure(`${model} refused the request`, response);
    const parsed = Interaction.safeParse(await response.json());
    if (!parsed.success) throw new VideoFailure(`${model} did not return a job to wait on.`);
    return parsed.data.id;
  };

  const poll = async (job: string) => {
    const response = await fetch(`${BASE_URL}/interactions/${encodeURIComponent(job)}`, { headers, signal: AbortSignal.timeout(60_000) });
    if (response.status === 404) throw new VideoFailure('Google no longer has this request. Try again.');
    if (!response.ok) throw await failure('Google could not say how the video is going', response);
    return Interaction.parse(await response.json());
  };

  const video = async (interaction: z.infer<typeof Interaction>): Promise<Buffer> => {
    const clip = interaction.steps
      ?.filter((step) => step.type === 'model_output')
      .flatMap((step) => step.content ?? [])
      .find((content) => content.type === 'video');
    if (clip?.data) return Buffer.from(clip.data, 'base64');
    if (clip?.uri) {
      const download = await fetch(clip.uri, { headers: { 'x-goog-api-key': apiKey }, signal: AbortSignal.timeout(120_000) });
      if (!download.ok) throw await failure('Could not download the finished video', download);
      return Buffer.from(await download.arrayBuffer());
    }
    // Finished, but with no video: Google's filters removed it.
    throw new VideoFailure(BLOCKED_MESSAGE, true);
  };

  const collect = async (job: string): Promise<Buffer> => {
    const giveUpAt = Date.now() + MAX_WAIT_MS;
    let misses = 0;
    for (;;) {
      let interaction: z.infer<typeof Interaction>;
      try {
        interaction = await poll(job);
        misses = 0;
      } catch (error) {
        if (error instanceof VideoFailure || ++misses > POLL_RETRIES) throw error;
        await sleep(pollEveryMs);
        continue;
      }
      if (interaction.status === 'completed') return video(interaction);
      if (interaction.status !== 'in_progress') {
        const reason = interaction.errors?.[0] ?? interaction.error;
        if (isBlock(reason?.code, reason?.message)) throw new VideoFailure(BLOCKED_MESSAGE, true);
        if (reason?.message)
          throw new VideoFailure(
            `Google couldn't make this video: ${withoutBilling(reason.message)}${typeof reason.code === 'string' ? ` (${reason.code})` : ''}`,
          );
        throw new VideoFailure(`The video ${interaction.status === 'cancelled' ? 'was cancelled' : 'could not be made'}.`);
      }
      if (Date.now() > giveUpAt) throw new VideoFailure('The video took too long to make. Try again later.');
      await sleep(pollEveryMs);
    }
  };

  return { submit, collect };
}
