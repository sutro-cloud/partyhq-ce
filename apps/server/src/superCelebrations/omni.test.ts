import { afterEach, describe, expect, it, vi } from 'vitest';
import { omniMaker } from './omni.ts';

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

  it("passes on Google's reason when it refuses or fails a request", async () => {
    vi.stubGlobal('fetch', async () => json({ error: { message: 'models/nope is not found' } }, 404));
    const maker = omniMaker({ apiKey: 'key', model: 'nope', pollEveryMs: 1 });
    await expect(maker.submit({ prompt: 'x', references: [] })).rejects.toThrow('nope refused the request (404): models/nope is not found');

    vi.stubGlobal('fetch', async () => json({ id: 'v1_job', status: 'failed', error: { message: 'Prompt blocked' } }));
    await expect(maker.collect('v1_job')).rejects.toThrow('Prompt blocked');

    vi.stubGlobal('fetch', async () => json(finished([{ type: 'text', text: 'I cannot make that.' }])));
    await expect(maker.collect('v1_job')).rejects.toThrow(/safety filter/);
  });
});
