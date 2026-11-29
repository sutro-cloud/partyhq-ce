import { afterEach, describe, expect, it, vi } from 'vitest';
import { BLOCKED_MESSAGE, omniMaker, type VideoFailure } from './omni.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const MP4 = Buffer.from('fake mp4 bytes');

/** A finished interaction, shaped like the one Gemini Omni Flash really returns. */
const finished = (content: unknown[]) => ({
  id: 'v1_job',
  status: 'completed',
  steps: [
    { type: 'user_input', content: [{ type: 'text', text: '…' }] },
    { type: 'thought', signature: 'x' },
    { type: 'model_output', content },
  ],
});

afterEach(() => vi.unstubAllGlobals());

describe('the Gemini Omni Flash video maker', () => {
  it('sends the characters and scene as a background job, then polls it until the video is ready', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const replies = [
      json({ id: 'v1_job', status: 'in_progress' }),
      json({ id: 'v1_job', status: 'in_progress' }),
      json(finished([{ type: 'video', mime_type: 'video/mp4', data: MP4.toString('base64') }])),
    ];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return replies.shift()!;
    });
    const maker = omniMaker({ apiKey: 'key', model: 'gemini-omni-1.2-flash', pollEveryMs: 1 });

    const job = await maker.submit({
      prompt: 'Dance!',
      references: [
        { bytes: Buffer.from('a'), mime: 'image/png' },
        { bytes: Buffer.from('b'), mime: 'image/png' },
      ],
    });
    expect(job).toBe('v1_job');
    const sent = JSON.parse(String(calls[0]!.init!.body));
    expect(calls[0]!.url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
    expect((calls[0]!.init!.headers as Record<string, string>)['x-goog-api-key']).toBe('key');
    expect(sent).toMatchObject({ model: 'gemini-omni-1.2-flash', background: true, response_format: { type: 'video', aspect_ratio: '16:9', duration: '6s' } });
    expect(sent.input).toEqual([
      { type: 'image', data: Buffer.from('a').toString('base64'), mime_type: 'image/png' },
      { type: 'image', data: Buffer.from('b').toString('base64'), mime_type: 'image/png' },
      { type: 'text', text: 'Dance!' },
    ]);

    expect(await maker.collect(job)).toEqual(MP4);
    expect(calls.slice(1).map((c) => c.url)).toEqual(Array(2).fill('https://generativelanguage.googleapis.com/v1beta/interactions/v1_job'));
  });

  it("passes on Google's reason when it refuses or fails a request for anything but its filters", async () => {
    vi.stubGlobal('fetch', async () => json({ error: { message: 'models/nope is not found' } }, 404));
    const maker = omniMaker({ apiKey: 'key', model: 'nope', pollEveryMs: 1 });
    const refused = await maker.submit({ prompt: 'x', references: [] }).catch((error: VideoFailure) => error);
    expect(refused).toMatchObject({ message: 'nope refused the request (404): models/nope is not found', blocked: false });

    vi.stubGlobal('fetch', async () => json({ id: 'v1_job', status: 'failed', error: { message: 'Internal error, try later' } }));
    expect(await maker.collect('v1_job').catch((error: VideoFailure) => error)).toMatchObject({
      message: "Google couldn't make this video: Internal error, try later",
      blocked: false,
    });

    // What Omni really answered for a request it couldn't take: its reasons come in `errors`, with a billing note.
    vi.stubGlobal('fetch', async () =>
      json({
        id: 'v1_job',
        status: 'failed',
        errors: [
          { message: 'There was a problem processing your request. You will only be charged for tokens successfully generated.', code: 'INVALID_ARGUMENT' },
        ],
      }),
    );
    expect(await maker.collect('v1_job').catch((error: VideoFailure) => error)).toMatchObject({
      message: "Google couldn't make this video: There was a problem processing your request. (INVALID_ARGUMENT)",
      blocked: false,
    });
  });

  it("marks a video Google's filters refused as blocked, wherever the refusal comes", async () => {
    const maker = omniMaker({ apiKey: 'key', model: 'gemini-omni-1.2-flash', pollEveryMs: 1 });
    const blocked = { message: BLOCKED_MESSAGE, blocked: true };
    // Refused up front.
    vi.stubGlobal('fetch', async () =>
      json({ error: { code: 'content_blocked', message: "Input blocked: This request was blocked by Gemini's filters." } }, 400),
    );
    expect(await maker.submit({ prompt: 'x', references: [] }).catch((error: VideoFailure) => error)).toMatchObject(blocked);
    // Failed while being made.
    vi.stubGlobal('fetch', async () =>
      json({
        id: 'v1_job',
        status: 'failed',
        error: { message: "The video was filtered out because it violated Google's Generative AI Prohibited Use policy." },
      }),
    );
    expect(await maker.collect('v1_job').catch((error: VideoFailure) => error)).toMatchObject(blocked);
    // Finished with no video in it.
    vi.stubGlobal('fetch', async () => json(finished([{ type: 'text', text: 'I cannot make that.' }])));
    expect(await maker.collect('v1_job').catch((error: VideoFailure) => error)).toMatchObject(blocked);
  });
});
