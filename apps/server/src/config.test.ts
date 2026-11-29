import { describe, expect, it } from 'vitest';
import { parseConfig } from './config.ts';

describe('parseConfig', () => {
  it('applies defaults and treats blank values as unset', () => {
    const config = parseConfig({ PORT: '', DATA_DIR: '', CUSTOM_DOMAIN: '' });
    expect(config).toMatchObject({ port: 8022, host: '0.0.0.0', customDomain: null, allowMultipleAdmins: false, secretKey: null });
    expect(config.dataDir).toMatch(/\/data$/);
  });

  it('needs nothing set to start', () => {
    expect(parseConfig({})).toMatchObject({ port: 8022, secureCookies: false });
  });

  it('turns on Secure cookies only when SECURE_COOKIES says so', () => {
    expect(parseConfig({ SECURE_COOKIES: 'true' }).secureCookies).toBe(true);
    expect(parseConfig({ SECURE_COOKIES: 'off' }).secureCookies).toBe(false);
    expect(() => parseConfig({ SECURE_COOKIES: 'maybe' })).toThrow();
  });

  it('reads a bare domain as https, and keeps a full address without its trailing slash', () => {
    expect(parseConfig({ CUSTOM_DOMAIN: 'party.example.com' }).customDomain).toBe('https://party.example.com');
    expect(parseConfig({ CUSTOM_DOMAIN: 'http://192.168.1.5:3000/' }).customDomain).toBe('http://192.168.1.5:3000');
  });

  it('lets more admins in only when ALLOW_MULTIPLE_ADMINS says so', () => {
    expect(parseConfig({ ALLOW_MULTIPLE_ADMINS: 'yes' }).allowMultipleAdmins).toBe(true);
  });
});
