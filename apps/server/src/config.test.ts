import { describe, expect, it } from 'vitest';
import { parseConfig } from './config.ts';

describe('parseConfig', () => {
  it('applies defaults and treats blank values as unset', () => {
    const config = parseConfig({ ADMIN_PIN: '1234', PORT: '', AVATAR_PROVIDER: '', OPENAI_API_KEY: '', DATA_DIR: '' });
    expect(config).toMatchObject({ port: 3000, host: '0.0.0.0', admin: { username: 'host', name: 'Host', pin: '1234' } });
    expect(config.avatar.provider).toBeNull();
    expect(config.avatar.openai.model).toBe('gpt-image-2.6-flare');
    expect(config.avatar.gemini.model).toBe('gemini-2.5-flash-image');
    expect(config.dataDir).toMatch(/\/data$/);
  });

  it('requires a 4-6 digit ADMIN_PIN', () => {
    expect(() => parseConfig({})).toThrow();
    expect(() => parseConfig({ ADMIN_PIN: '12' })).toThrow();
  });

  it('infers the avatar provider from whichever key is set', () => {
    expect(parseConfig({ ADMIN_PIN: '1234', GEMINI_API_KEY: 'g' }).avatar.provider).toBe('gemini');
    expect(parseConfig({ ADMIN_PIN: '1234', OPENAI_API_KEY: 'o', GEMINI_API_KEY: 'g' }).avatar.provider).toBe('openai');
  });

  it('honors an explicit choice, including none, and ignores a choice with no key', () => {
    const keys = { ADMIN_PIN: '1234', OPENAI_API_KEY: 'o', GEMINI_API_KEY: 'g' };
    expect(parseConfig({ ...keys, AVATAR_PROVIDER: 'gemini' }).avatar.provider).toBe('gemini');
    expect(parseConfig({ ...keys, AVATAR_PROVIDER: 'none' }).avatar.provider).toBeNull();
    expect(parseConfig({ ADMIN_PIN: '1234', AVATAR_PROVIDER: 'openai' }).avatar.provider).toBeNull();
  });
});
