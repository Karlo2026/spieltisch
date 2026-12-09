import { placementPointsByPlace } from '@spieltisch/core';

/**
 * Platzierungspunkte für `mine` gegen die Endsummen der anderen; bei Gleichstand der Mittelwert
 * der betroffenen Plätze, wie in `scoreGame`.
 */
export function payoff(mine: number, others: readonly number[]): number {
  const byPlace = placementPointsByPlace(others.length + 1);
  const better = others.filter((total) => total > mine).length;
  const tied = others.filter((total) => total === mine).length + 1;
  const shared = byPlace.slice(better, better + tied).reduce((a, b) => a + b, 0);
  return shared / tied;
}
