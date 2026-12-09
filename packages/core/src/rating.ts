import { placementPointsByPlace } from './placement.ts';

/**
 * Elo-Wertung des Menschen für den dynamischen Modus; nur im Einzelspielermodus. Sie liegt auf
 * derselben Skala wie die im Labor gemessenen Bot-Wertungen (400 Punkte Abstand ≙ 10:1 im
 * Zweikampf). `played` zählt Runden oder Partien, je nachdem, was das Spiel wertet.
 */
export interface PlayerRating {
  readonly rating: number;
  readonly played: number;
}

/** Wie stark sich eine Wertung insgesamt auswirkt; zu Beginn doppelt, damit sie schnell passt. */
const K = 40;
const PROVISIONAL = 10;

/** Wahrscheinlichkeit, im Zweikampf vor einem Gegner zu landen. */
export function winProbability(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400));
}

/**
 * Paarweise Anpassung: Jeder Gegner ist ein Zweikampf, gewonnen, wenn der Mensch vor ihm liegt;
 * ein geteilter Platz zählt halb. `places[platz]` ist die Platzzahl (kleiner = besser), `own` der
 * Platz des Menschen. Der Faktor wird auf die Gegner verteilt, damit eine Partie zu sechst nicht
 * mehr zählt als zu zweit.
 */
export function updateRating(
  current: PlayerRating,
  places: readonly number[],
  own: number,
  opponentRating: number,
): PlayerRating {
  const opponents = places.length - 1;
  const ownPlace = places[own] ?? 0;
  const k = (current.played < PROVISIONAL ? 2 * K : K) / opponents;
  const expected = winProbability(current.rating, opponentRating);
  let change = 0;
  places.forEach((place, seat) => {
    if (seat === own) return;
    const won = ownPlace < place ? 1 : ownPlace === place ? 0.5 : 0;
    change += k * (won - expected);
  });
  return { rating: current.rating + change, played: current.played + 1 };
}

function binomial(n: number, k: number, p: number): number {
  let coefficient = 1;
  for (let i = 1; i <= k; i++) coefficient = (coefficient * (n - k + i)) / i;
  return coefficient * p ** k * (1 - p) ** (n - k);
}

/**
 * Erwartete Platzierungspunkte gegen einen Tisch aus lauter Gegnern derselben Wertung. Modell:
 * Jeder Zweikampf ist unabhängig; wer k Gegner schlägt, landet auf Platz n − k.
 */
export function expectedPlacementPoints(
  rating: number,
  opponentRating: number,
  playerCount: number,
): number {
  const opponents = playerCount - 1;
  const p = winProbability(rating, opponentRating);
  const byPlace = placementPointsByPlace(playerCount);
  let expected = 0;
  for (let beaten = 0; beaten <= opponents; beaten++) {
    expected += binomial(opponents, beaten, p) * (byPlace[opponents - beaten] ?? 0);
  }
  return expected;
}

/** Etwas mit einer Wertung, etwa ein Bot-Profil auf der Leiter. */
export interface Rated {
  readonly rating: number | null;
}

/** Die Sprosse, gegen die der Mensch im Schnitt etwa 0 Platzierungspunkte erwartet. */
export function chooseRung<T extends Rated>(
  ladder: readonly T[],
  rating: number,
  playerCount: number,
): T {
  const gap = (rung: T): number =>
    Math.abs(expectedPlacementPoints(rating, rung.rating ?? 0, playerCount));
  const [first, ...rest] = ladder;
  if (first === undefined) throw new Error('Die Leiter ist leer');
  return rest.reduce((best, rung) => (gap(rung) < gap(best) ? rung : best), first);
}

/** Der Eintrag mit der nächstliegenden Wertung, für die Anzeige „etwa Stark“. */
export function nearestRated<T>(
  items: readonly T[],
  rating: number,
  ratingOf: (item: T) => number | null,
): T | undefined {
  const distance = (item: T): number => Math.abs((ratingOf(item) ?? 0) - rating);
  return [...items].sort((a, b) => distance(a) - distance(b))[0];
}
