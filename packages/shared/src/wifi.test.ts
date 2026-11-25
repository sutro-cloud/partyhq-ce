import { describe, expect, it } from 'vitest';
import { wifiQrText } from './wifi.ts';

describe('wifiQrText', () => {
  it('joins a WPA network with its password', () => {
    expect(wifiQrText('Party House', 'gravy2026')).toBe('WIFI:T:WPA;S:Party House;P:gravy2026;;');
  });

  it('joins an open network without one', () => {
    expect(wifiQrText('Guests', '')).toBe('WIFI:T:nopass;S:Guests;;');
  });

  it('escapes the characters the format reserves', () => {
    expect(wifiQrText('Pie;Hards', String.raw`a:b,c"d\e`)).toBe(String.raw`WIFI:T:WPA;S:Pie\;Hards;P:a\:b\,c\"d\\e;;`);
  });
});
