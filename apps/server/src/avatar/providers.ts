import type { ReactionKind } from '@playgiving/shared';
import { z } from 'zod';
import type { AvatarProviderName, Config } from '../config.ts';
import { EXTENSION_BY_MIME, sniffImageMime } from '../media/uploads.ts';
import { buildAvatarPrompt, buildLogoPrompt } from './prompt.ts';

export type Image = { bytes: Buffer; mime: string };
/**
 * `reference` is the shared style image that keeps every character in one look, or null for the first one.
 * With `reaction`, `photo` is the player's finished avatar and the result is that character pulling the reaction's face.
 */
export type AvatarRequest = { photo: Image; reference: Image | null; style: string; reaction?: ReactionKind; instructions?: string };
export type GenerateAvatar = (request: AvatarRequest) => Promise<Image>;
export type AvatarProvider = { name: AvatarProviderName; generate: GenerateAvatar };

const TIMEOUT_MS = 180_000;
const GIF = { frames: 8, frameMs: 120, size: '512x512' } as const;
/** GIF output is an account-gated preview, and older models reject it; these statuses mean "try a still". */
const GIF_REFUSED = new Set([400, 403, 404]);

class ProviderFailure extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const imageBlob = (image: Image) => new Blob([new Uint8Array(image.bytes)], { type: image.mime });
const fileName = (base: string, image: Image) => `${base}.${EXTENSION_BY_MIME[image.mime] ?? 'png'}`;

const ProviderErrorBody = z.object({ error: z.object({ message: z.string() }) });

async function failure(provider: string, response: Response): Promise<ProviderFailure> {
  const text = await response.text().catch(() => '');
  let detail = text.slice(0, 300) || response.statusText;
  try {
    detail = ProviderErrorBody.parse(JSON.parse(text)).error.message;
  } catch {
    // Not the provider's JSON error shape; the raw text is the best detail available.
  }
  return new ProviderFailure(response.status, `${provider} returned ${response.status}: ${detail}`);
}

const OpenAiImages = z.object({ data: z.array(z.object({ b64_json: z.string() })).min(1) });

export function openAiProvider({ apiKey, model }: { apiKey: string; model: string }): GenerateAvatar {
  const edit = async ({ photo, reference, style, reaction, instructions }: AvatarRequest, animated: boolean): Promise<Image> => {
    const form = new FormData();
    form.set('model', model);
    form.set('prompt', buildAvatarPrompt({ style, withReference: reference !== null, reaction, animated, instructions }));
    form.set('quality', 'medium');
    form.set('background', 'transparent');
    if (animated) {
      form.set('output_format', 'gif');
      form.set('size', GIF.size);
      form.set('frame_count', String(GIF.frames));
      form.set('frame_duration_ms', String(GIF.frameMs));
    } else {
      form.set('size', '1024x1024');
    }
    form.append('image[]', imageBlob(photo), fileName('photo', photo));
    if (reference) form.append('image[]', imageBlob(reference), fileName('style', reference));

    const response = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw await failure('OpenAI', response);
    const parsed = OpenAiImages.safeParse(await response.json());
    if (!parsed.success) throw new Error('OpenAI returned no image.');
    const bytes = Buffer.from(parsed.data.data[0]!.b64_json, 'base64');
    return { bytes, mime: sniffImageMime(bytes) ?? 'image/png' };
  };

  return async (request) => {
    try {
      return await edit(request, true);
    } catch (error) {
      if (error instanceof ProviderFailure && GIF_REFUSED.has(error.status)) return edit(request, false);
      throw error;
    }
  };
}

const GeminiPart = z.object({
  text: z.string().optional(),
  inlineData: z.object({ mimeType: z.string().optional(), data: z.string() }).optional(),
  inline_data: z.object({ mime_type: z.string().optional(), data: z.string() }).optional(),
});
const GeminiResponse = z.object({
  candidates: z.array(z.object({ content: z.object({ parts: z.array(GeminiPart).default([]) }).optional() })).default([]),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
});

/** One Gemini image request: a text prompt plus any input images, answered with the first image part. */
async function geminiImage({ apiKey, model }: { apiKey: string; model: string }, prompt: string, inputs: Image[]): Promise<Image> {
  const images = inputs.map((image) => ({
    inline_data: { mime_type: image.mime, data: image.bytes.toString('base64') },
  }));
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, ...images] }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw await failure('Gemini', response);
  const parsed = GeminiResponse.safeParse(await response.json());
  const parts = parsed.success ? parsed.data.candidates.flatMap((c) => c.content?.parts ?? []) : [];
  for (const part of parts) {
    const camel = part.inlineData;
    const snake = part.inline_data;
    const data = camel?.data ?? snake?.data;
    if (data) return { bytes: Buffer.from(data, 'base64'), mime: camel?.mimeType ?? snake?.mime_type ?? 'image/png' };
  }
  const reason = parsed.success ? (parsed.data.promptFeedback?.blockReason ?? parts.find((p) => p.text)?.text) : undefined;
  throw new Error(`Gemini returned no image${reason ? `: ${reason}` : '.'}`);
}

export function geminiProvider(options: { apiKey: string; model: string }): GenerateAvatar {
  return ({ photo, reference, style, reaction, instructions }) =>
    geminiImage(options, buildAvatarPrompt({ style, withReference: reference !== null, reaction, animated: false, instructions }), [photo, ...(reference ? [reference] : [])]);
}

/** Draws a theme logo from a description. Null when no AI provider is set up. */
export type DrawLogo = (description: string) => Promise<Image>;

function openAiLogo({ apiKey, model }: { apiKey: string; model: string }): DrawLogo {
  const draw = async (description: string, transparent: boolean): Promise<Image> => {
    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: buildLogoPrompt(description),
        size: '1024x1024',
        quality: 'medium',
        output_format: 'png',
        ...(transparent ? { background: 'transparent' } : {}),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw await failure('OpenAI', response);
    const parsed = OpenAiImages.safeParse(await response.json());
    if (!parsed.success) throw new Error('OpenAI returned no image.');
    const bytes = Buffer.from(parsed.data.data[0]!.b64_json, 'base64');
    return { bytes, mime: sniffImageMime(bytes) ?? 'image/png' };
  };
  return async (description) => {
    try {
      return await draw(description, true);
    } catch (error) {
      // Some models refuse a transparent background; the theme service clears a flat one itself.
      if (error instanceof ProviderFailure && error.status === 400) return draw(description, false);
      throw error;
    }
  };
}

export function createLogoDrawer(config: Config): DrawLogo | null {
  const { provider, openai, gemini } = config.avatar;
  if (provider === 'openai' && openai.apiKey) return openAiLogo({ apiKey: openai.apiKey, model: openai.model });
  if (provider === 'gemini' && gemini.apiKey) {
    const options = { apiKey: gemini.apiKey, model: gemini.model };
    return (description) => geminiImage(options, buildLogoPrompt(description), []);
  }
  return null;
}

const REGISTRY: Record<AvatarProviderName, (avatar: Config['avatar']) => GenerateAvatar | null> = {
  openai: ({ openai }) => (openai.apiKey ? openAiProvider({ apiKey: openai.apiKey, model: openai.model }) : null),
  gemini: ({ gemini }) => (gemini.apiKey ? geminiProvider({ apiKey: gemini.apiKey, model: gemini.model }) : null),
};

export function createAvatarProvider(config: Config): AvatarProvider | null {
  const name = config.avatar.provider;
  const generate = name ? REGISTRY[name](config.avatar) : null;
  return name && generate ? { name, generate } : null;
}
