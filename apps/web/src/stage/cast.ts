import type { ReactionKind } from '@playgiving/shared';
import type { Roster } from '../api/queries.ts';

/** Who appears in a scene. Kept free of Pixi so pages can describe a cast without loading the renderer. */
export type CastMember = {
  id: string;
  name: string;
  imageUrl: string | null;
  /** Looked up when a reaction arrives, so new faces never force the scene to rebuild. */
  reactionFaces: Partial<Record<ReactionKind, string>>;
};
export type CastTeam = { id: string; name: string; emoji: string; color: string; members: CastMember[] };

export function castFromRosters(rosters: Roster[]): CastTeam[] {
  return rosters.map(({ team, players }) => ({
    id: team.id,
    name: team.name,
    emoji: team.emoji,
    color: team.color,
    members: players.map((p) => ({ id: p.id, name: p.name, imageUrl: p.avatarUrl ?? p.photoUrl, reactionFaces: p.reactionFaces })),
  }));
}

/** Changes whenever a scene would look different, so a canvas knows when to rebuild. */
export function castKey(teams: CastTeam[]): string {
  return teams.map((t) => `${t.id}:${t.color}:${t.emoji}:${t.members.map((m) => `${m.id}~${m.name}~${m.imageUrl ?? ''}`).join(',')}`).join('|');
}

const SAMPLE_TEAMS = [
  { emoji: '🥧', color: '#ff8c42', names: ['Ada', 'Bo', 'Cy'] },
  { emoji: '🌽', color: '#2fa8ff', names: ['Dot', 'Eli', 'Fay'] },
  { emoji: '🍁', color: '#9b5de5', names: ['Gus', 'Hana', 'Ike'] },
];

export const SAMPLE_CAST: CastTeam[] = SAMPLE_TEAMS.map(({ emoji, color, names }, t) => ({
  id: `sample-${t}`,
  name: `Team ${t + 1}`,
  emoji,
  color,
  members: names.map((name) => ({ id: `sample-${name}`, name, imageUrl: null, reactionFaces: {} })),
}));
