import { TEAM_COLORS } from '@playgiving/shared';
import { describe, expect, it } from 'vitest';
import { buildCelebrationPrompt, colorName } from './prompt.ts';

describe('the celebration prompt', () => {
  it('names every team colour the app offers', () => {
    expect(TEAM_COLORS.map(colorName)).toEqual(['red', 'blue', 'yellow', 'green', 'purple', 'orange', 'pink', 'teal']);
    expect(['#ffffff', '#111111', '#808080'].map(colorName)).toEqual(['white', 'black', 'gray']);
  });

  it('asks for team-colour accents only for characters on a team', () => {
    const prompt = buildCelebrationPrompt({
      stars: [
        { name: 'Ann', teamColor: '#4cd964' },
        { name: 'Bob', teamColor: null },
      ],
      scene: 'Dancing',
    });
    expect(prompt).toContain("Ann's team color is green (#4cd964).");
    expect(prompt).not.toContain("Bob's team color");
    expect(buildCelebrationPrompt({ stars: [{ name: 'Cy', teamColor: null }], scene: 'Dancing' })).not.toContain('team color');
  });

  it("lets the player's scene set the mood, with joy only as the default", () => {
    const prompt = buildCelebrationPrompt({ stars: [{ name: 'Ann', teamColor: null }], scene: 'Sadly watching the pie fall' });
    expect(prompt).toContain('What happens: Sadly watching the pie fall');
    expect(prompt).toContain('The scene above sets the mood, so follow it');
    expect(prompt).not.toMatch(/victory celebration|triumphant/);
  });
});
