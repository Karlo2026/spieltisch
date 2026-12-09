/**
 * Platzierungspunkte je Platz: Platz 1 +2, letzter −2; ab 4 Spielern zusätzlich Platz 2 +1 und
 * vorletzter −1. Die Summe ist immer 0; allein am Tisch gibt es nichts zu gewinnen.
 */
export function placementPointsByPlace(playerCount: number): readonly number[] {
  const points = new Array<number>(playerCount).fill(0);
  if (playerCount < 2) return points;
  points[0] = 2;
  points[playerCount - 1] = -2;
  if (playerCount >= 4) {
    points[1] = 1;
    points[playerCount - 2] = -1;
  }
  return points;
}
