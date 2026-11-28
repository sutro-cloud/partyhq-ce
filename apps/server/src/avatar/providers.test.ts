import { afterEach, describe, expect, it, vi } from 'vitest';
import { openAiProvider } from './providers.ts';

const photo = { bytes: Buffer.from('photo-bytes'), mime: 'image/jpeg' };
const reference = { bytes: Buffer.from('style-bytes'), mime: 'image/png' };
const GIF_BYTES = Buffer.concat([Buffer.from('GIF89a'), Buffer.from('frames')]);
const PNG_BYTES = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('still')]);
afterEach(() => vi.unstubAllGlobals());

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn(async () => responses.shift() ?? Response.json({ error: { message: 'no more stubs' } }, { status: 500 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
const sentForm = (fetchMock: ReturnType<typeof stubFetch>, call = 0) => (fetchMock.mock.calls[call] as unknown as [string, RequestInit])[1].body as FormData;
const imageReply = (bytes: Buffer) => Response.json({ data: [{ b64_json: bytes.toString('base64') }] });

describe('openai provider', () => {
  it('asks for a looping GIF and sends the photo and the style reference as images', async () => {
    const fetchMock = stubFetch(imageReply(GIF_BYTES));
    const image = await openAiProvider({ apiKey: 'sk-test', model: 'gpt-image-2.6-flare' })({ photo, reference, style: 'chunky toy style' });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/images/edits');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer sk-test');
    const form = sentForm(fetchMock);
    expect(form.get('model')).toBe('gpt-image-2.6-flare');
    expect(form.get('output_format')).toBe('gif');
    expect(form.get('frame_count')).toBe('8');
    expect(form.get('size')).toBe('512x512');
    expect(form.get('prompt')).toContain('chunky toy style');
    expect(form.get('prompt')).toContain('second image shows a DIFFERENT person');
    expect(form.get('background')).toBe('transparent');
    expect(form.get('prompt')).toContain('Fully transparent background');
    expect(form.get('prompt')).toContain('Do not copy its background');
    const [sentPhoto, sentStyle] = form.getAll('image[]') as File[];
    expect(Buffer.from(await sentPhoto!.arrayBuffer()).toString()).toBe('photo-bytes');
    expect(sentPhoto!.name).toBe('photo.jpg');
    expect(Buffer.from(await sentStyle!.arrayBuffer()).toString()).toBe('style-bytes');
    expect(image).toEqual({ bytes: GIF_BYTES, mime: 'image/gif' });
  });

  it('leaves the reference instructions out when there is no style yet', async () => {
    const fetchMock = stubFetch(imageReply(GIF_BYTES));
    await openAiProvider({ apiKey: 'k', model: 'm' })({ photo, reference: null, style: 's' });
    const form = sentForm(fetchMock);
    expect(form.getAll('image[]')).toHaveLength(1);
    expect(form.get('prompt')).not.toContain('second image');
  });

  it('passes extra instructions for one avatar, and leaves them out when there are none', async () => {
    const fetchMock = stubFetch(imageReply(GIF_BYTES), imageReply(GIF_BYTES));
    const generate = openAiProvider({ apiKey: 'k', model: 'm' });
    await generate({ photo, reference, style: 's', instructions: 'Her eyes are green' });
    await generate({ photo, reference, style: 's' });
    expect(sentForm(fetchMock, 0).get('prompt')).toContain('Also follow these instructions about this person: Her eyes are green');
    expect(sentForm(fetchMock, 1).get('prompt')).not.toContain('Also follow these instructions');
  });

  it('asks for the same character pulling the reaction face, hands-free', async () => {
    const fetchMock = stubFetch(imageReply(GIF_BYTES));
    await openAiProvider({ apiKey: 'k', model: 'm' })({ photo, reference: null, style: 's', reaction: 'cry' });
    const prompt = String(sentForm(fetchMock).get('prompt'));
    expect(prompt).toContain('Redraw this exact character');
    expect(prompt).toContain('tears streaming');
    expect(prompt).toContain('No hands');
    expect(prompt).not.toContain('photo of the person');
    expect(prompt).toContain('Fully transparent background');
    expect(sentForm(fetchMock).get('background')).toBe('transparent');
  });

  it('falls back to a still PNG when GIF output is refused', async () => {
    const fetchMock = stubFetch(Response.json({ error: { message: 'GIF output requires preview access' } }, { status: 403 }), imageReply(PNG_BYTES));
    const image = await openAiProvider({ apiKey: 'k', model: 'm' })({ photo, reference, style: 's' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const still = sentForm(fetchMock, 1);
    expect(still.get('output_format')).toBeNull();
    expect(still.get('frame_count')).toBeNull();
    expect(still.get('size')).toBe('1024x1024');
    expect(still.get('prompt')).not.toContain('GIF');
    expect(image.mime).toBe('image/png');
  });

  it('does not retry other failures and surfaces the provider message', async () => {
    const fetchMock = stubFetch(Response.json({ error: { message: 'Incorrect API key provided' } }, { status: 401 }));
    await expect(openAiProvider({ apiKey: 'k', model: 'm' })({ photo, reference: null, style: 's' })).rejects.toThrow(
      'OpenAI returned 401: Incorrect API key provided',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
