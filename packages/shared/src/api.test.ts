import { describe, expect, it } from 'vitest';
import { buildPath, CreatePlayerBody, UpdatePlayerBody } from './api.ts';
import { parseInstagramId, parseVideoLink, parseYouTubeId, videoLinkUrl } from './media.ts';

describe('parseYouTubeId', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'dQw4w9WgXcQ'],
    ['youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://m.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/live/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
  ])('reads %s', (input, id) => {
    expect(parseYouTubeId(input)).toBe(id);
  });

  it.each(['https://vimeo.com/123', 'not a url', 'https://youtube.com/watch?v=short'])('rejects %s', (input) => {
    expect(parseYouTubeId(input)).toBeNull();
  });
});

describe('parseInstagramId', () => {
  it.each([
    ['https://www.instagram.com/reel/DCgGzKqyB4j/', 'DCgGzKqyB4j'],
    ['https://www.instagram.com/reel/DCgGzKqyB4j/?igsh=MWQ1ZGUxMzBkMA==', 'DCgGzKqyB4j'],
    ['instagram.com/p/C9xYz_12-ab', 'C9xYz_12-ab'],
    ['https://www.instagram.com/reels/DCgGzKqyB4j/', 'DCgGzKqyB4j'],
    ['https://www.instagram.com/tv/B8abcDEFghi/', 'B8abcDEFghi'],
    ['https://www.instagram.com/somebody/reel/DCgGzKqyB4j/', 'DCgGzKqyB4j'],
    ['https://m.instagram.com/p/C9xYz_12-ab/', 'C9xYz_12-ab'],
    ['https://instagr.am/p/C9xYz_12-ab/', 'C9xYz_12-ab'],
  ])('reads %s', (input, id) => {
    expect(parseInstagramId(input)).toBe(id);
  });

  it.each(['https://www.instagram.com/somebody/', 'https://www.instagram.com/explore/tags/turkey/', 'https://example.com/reel/DCgGzKqyB4j/', 'not a url'])(
    'rejects %s',
    (input) => {
      expect(parseInstagramId(input)).toBeNull();
    },
  );

  it('tells YouTube and Instagram links apart, and writes each back as a link', () => {
    expect(parseVideoLink('https://youtu.be/dQw4w9WgXcQ')).toEqual({ kind: 'youtube', youtubeId: 'dQw4w9WgXcQ' });
    expect(parseVideoLink('https://www.instagram.com/reel/DCgGzKqyB4j/')).toEqual({ kind: 'instagram', instagramId: 'DCgGzKqyB4j' });
    expect(parseVideoLink('https://vimeo.com/123')).toBeNull();
    const link = videoLinkUrl({ kind: 'instagram', instagramId: 'DCgGzKqyB4j' });
    expect(parseVideoLink(link)).toEqual({ kind: 'instagram', instagramId: 'DCgGzKqyB4j' });
  });
});

describe('buildPath', () => {
  it('fills and encodes params', () => {
    expect(buildPath('/api/players/:id/avatar', { id: 'a b' })).toBe('/api/players/a%20b/avatar');
  });
});

describe('player bodies', () => {
  it('normalizes usernames and defaults role on create', () => {
    expect(CreatePlayerBody.parse({ name: 'Aunt Jo', username: ' AuntJo ', pin: '1234' })).toEqual({
      name: 'Aunt Jo',
      username: 'auntjo',
      pin: '1234',
      role: 'player',
      teamId: null,
    });
  });

  it('leaves omitted fields out of an update', () => {
    expect(UpdatePlayerBody.parse({ name: 'Jo' })).toEqual({ name: 'Jo' });
  });

  it('rejects non-numeric PINs', () => {
    expect(CreatePlayerBody.safeParse({ name: 'X', username: 'xx', pin: '12ab' }).success).toBe(false);
  });
});
