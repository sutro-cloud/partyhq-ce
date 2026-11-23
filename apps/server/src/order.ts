/** Requested ids first (known ones only, once each), then everything else in its current order. */
export function applyOrder(currentIds: readonly string[], requestedIds: readonly string[]): string[] {
  const known = new Set(currentIds);
  const requested = [...new Set(requestedIds)].filter((id) => known.has(id));
  const requestedSet = new Set(requested);
  return [...requested, ...currentIds.filter((id) => !requestedSet.has(id))];
}
