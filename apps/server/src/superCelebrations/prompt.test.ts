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
        { name: 'Ann', teamColor: '#4cd964', images: 3 },
        { name: 'Bob', teamColor: null, images: 3 },
      ],
      scene: 'Dancing',
    });
    expect(prompt).toContain("Ann's team color is green.");
    // A colour code in the prompt ends up painted on the set, so only the colour's name goes in.
    expect(prompt).not.toContain('#4cd964');
    expect(prompt).not.toContain("Bob's team color");
    expect(buildCelebrationPrompt({ stars: [{ name: 'Cy', teamColor: null, images: 1 }], scene: 'Dancing' })).not.toContain('team color');
  });

  it('says which reference images show which character, in the order they are sent', () => {
    const two = buildCelebrationPrompt({
      stars: [
        { name: 'Cata', teamColor: null, images: 3 },
        { name: 'Ceci', teamColor: null, images: 2 },
      ],
      scene: 'Hugging',
    });
    expect(two).toContain('Images 1 to 3 all show Cata: the character portrait first');
    expect(two).toContain('Images 4 to 5 all show Ceci: the character portrait first');
    expect(two).toContain('Cata and Ceci are two different people');
    const one = buildCelebrationPrompt({ stars: [{ name: 'Ale', teamColor: null, images: 1 }], scene: 'Flamenco' });
    expect(one).toContain('One character stars in it: Ale.');
    expect(one).toContain('Image 1 shows Ale.');
  });

  it("lets the player's scene set the mood, with joy only as the default", () => {
    const prompt = buildCelebrationPrompt({ stars: [{ name: 'Ann', teamColor: null, images: 1 }], scene: 'Sadly watching the pie fall' });
    expect(prompt).toContain('What happens: Sadly watching the pie fall');
    expect(prompt).toContain('The scene above sets the mood, so follow it');
    expect(prompt).not.toMatch(/victory celebration|triumphant/);
  });
});
