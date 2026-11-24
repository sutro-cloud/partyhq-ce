import { describe, expect, it } from 'vitest';
import { parseConfig } from './config.ts';

describe('parseConfig', () => {
  it('applies defaults and treats blank values as unset', () => {
    const config = parseConfig({ PORT: '', AVATAR_PROVIDER: '', OPENAI_API_KEY: '', DATA_DIR: '' });
    expect(config).toMatchObject({ port: 3000, host: '0.0.0.0' });
    expect(config.avatar.provider).toBeNull();
    expect(config.avatar.openai.model).toBe('gpt-image-2.6-flare');
    expect(config.avatar.gemini.model).toBe('gemini-2.5-flash-image');
    expect(config.dataDir).toMatch(/\/data$/);
  });

  it('needs nothing set to start', () => {
    expect(parseConfig({})).toMatchObject({ port: 3000, secureCookies: false });
  });

  it('turns on Secure cookies only when SECURE_COOKIES says so', () => {
    expect(parseConfig({ SECURE_COOKIES: 'true' }).secureCookies).toBe(true);
    expect(parseConfig({ SECURE_COOKIES: 'off' }).secureCookies).toBe(false);
    expect(() => parseConfig({ SECURE_COOKIES: 'maybe' })).toThrow();
  });

  it('infers the avatar provider from whichever key is set', () => {
    expect(parseConfig({ GEMINI_API_KEY: 'g' }).avatar.provider).toBe('gemini');
    expect(parseConfig({ OPENAI_API_KEY: 'o', GEMINI_API_KEY: 'g' }).avatar.provider).toBe('openai');
  });

  it('honors an explicit choice, including none, and ignores a choice with no key', () => {
    const keys = { OPENAI_API_KEY: 'o', GEMINI_API_KEY: 'g' };
    expect(parseConfig({ ...keys, AVATAR_PROVIDER: 'gemini' }).avatar.provider).toBe('gemini');
    expect(parseConfig({ ...keys, AVATAR_PROVIDER: 'none' }).avatar.provider).toBeNull();
    expect(parseConfig({ AVATAR_PROVIDER: 'openai' }).avatar.provider).toBeNull();
  });
});
