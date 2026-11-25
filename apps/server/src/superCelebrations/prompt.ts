import { SUPER_CELEBRATION_SECONDS } from '@playgiving/shared';

/**
 * A character in the video: their name, their team's colour if they are on a team, and how many of the reference
 * images show them (their portrait first, then the same face with other expressions). Images come grouped by
 * character, in the order the characters are listed.
 */
export type Star = { name: string; teamColor: string | null; images: number };

/** A plain colour name for a hex colour, which video models follow more reliably than the code alone. */
export function colorName(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  const saturation = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * lightness - 1));
  if (saturation < 0.15 || chroma < 0.08) return lightness > 0.85 ? 'white' : lightness < 0.15 ? 'black' : 'gray';
  const hue = (max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) * 60;
  const names: [number, string][] = [
    [15, 'red'],
    [40, 'orange'],
    [70, 'yellow'],
    [160, 'green'],
    [190, 'teal'],
    [250, 'blue'],
    [290, 'purple'],
    [345, 'pink'],
    [360, 'red'],
  ];
  return names.find(([upTo]) => hue < upTo)![1];
}

/** "Image 1 shows" or "Images 4 to 6 all show": which of the reference images are one character's. */
function imagesOf(first: number, count: number): string {
  return count === 1 ? `Image ${first} shows` : `Images ${first} to ${first + count - 1} all show`;
}

/** How the reference images map to the characters, in plain words: Omni takes images first, then one text. */
function castLines(stars: Star[]): string[] {
  let next = 1;
  const lines = stars.map(({ name, images }) => {
    const line = `${imagesOf(next, images)} ${name}${images > 1 ? ': the character portrait first, then the same face with other expressions' : ''}.`;
    next += images;
    return line;
  });
  if (stars.length === 1) return [`One character stars in it: ${stars[0]!.name}.`, ...lines];
  const [a, b] = stars.map((star) => star.name);
  return [
    `Two characters star in it, together: ${a} and ${b}.`,
    ...lines,
    `${a} and ${b} are two different people: give each one their own face and look from their own images, and never swap or blend them.`,
  ];
}

/**
 * What the video AI is told. The characters come from the reference images (the players' avatars and a few of
 * their reaction faces), and the world around them is drawn in the avatars' own art style, so the video looks
 * like the show's cast. The player's scene sets the mood (a sad moment or a taunt is fine); joyful is only the
 * default. Each character wears a touch of their team's colour, named in words: a colour code in the prompt
 * ends up written on the set.
 */
export function buildCelebrationPrompt({ stars, scene }: { stars: Star[]; scene: string }): string {
  const colors = stars.flatMap(({ name, teamColor }) => (teamColor ? [`${name}'s team color is ${colorName(teamColor)}.`] : []));
  return [
    `A ${SUPER_CELEBRATION_SECONDS}-second celebration moment for a family party game show.`,
    ...castLines(stars),
    'Keep every character exactly as drawn in their reference images: the same face, eyes, eyebrows, hair, glasses or none, skin tone, age, and proportions, and the same outfit apart from any team-color accents. Give them simple bodies that match that look.',
    ...(colors.length
      ? [
          `Work each character's team color into their clothing as a subtle accent, such as a scarf, trim, stripes, a cap, or sneakers, not a full costume change. ${colors.join(' ')}`,
        ]
      : []),
    'Draw the whole world (the setting, props, crowd, sky, and lighting) in exactly the same art style as the reference characters, with the same rendering, outlines, shading, and color palette, so it looks like one animated film.',
    `What happens: ${scene}`,
    'The scene above sets the mood, so follow it: a victory, a sad or dramatic moment, teasing a rival they just beat, or anything else it describes. Only if it gives no mood, make it joyful and over the top. Either way, fill it with movement from the very first second and end on a big final pose that fits the mood.',
    'Family friendly. No text, numbers, color codes, captions, logos, or watermarks anywhere on screen, including signs and screens on the set. Sound: music and sound effects that fit the mood (upbeat celebration music and cheering unless the scene calls for something else); no speech.',
  ].join('\n');
}
