import { describe, expect, it } from 'vitest';
import { gameSongSource, type Song } from './models.ts';

const song: Song = { kind: 'file', url: '/uploads/a.mp3', name: 'A' };

describe('gameSongSource', () => {
  it('names where a game song comes from', () => {
    expect(gameSongSource({ music: song, noMusic: false }, { defaultMusic: song })).toBe('own');
    expect(gameSongSource({ music: null, noMusic: false }, { defaultMusic: song })).toBe('default');
    expect(gameSongSource({ music: song, noMusic: true }, { defaultMusic: song })).toBe('off');
    expect(gameSongSource({ music: null, noMusic: false }, { defaultMusic: null })).toBe('missing');
  });
});
