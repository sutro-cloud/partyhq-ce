/** Random, balanced teams: sizes differ by at most one. */
export function dealEvenly<P, T>(players: readonly P[], teams: readonly T[], random: () => number = Math.random): { player: P; team: T }[] {
  const deck = [...players];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  const offset = Math.floor(random() * Math.max(1, teams.length));
  return teams.length === 0 ? [] : deck.map((player, i) => ({ player, team: teams[(i + offset) % teams.length]! }));
}
