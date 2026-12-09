import type { BotProfile, Level } from '@kniffel/bots';
import { placementPointsByPlace, type GameScore } from '@kniffel/engine';
import { HUMAN } from './match.ts';

/**
 * Elo-Wertung des Menschen, auf derselben Skala wie die im Labor gemessenen Bot-Wertungen
 * (400 Punkte Abstand ≙ 10:1 im Zweikampf). Sie wird nach jeder Partie fortgeschrieben.
 */
export interface PlayerRating {
  readonly rating: number;
  readonly games: number;
}

/** Wie stark sich eine Partie insgesamt auswirkt; in den ersten Partien doppelt. */
const GAME_K = 40;
const PROVISIONAL_GAMES = 10;

/** Wahrscheinlichkeit, im Zweikampf vor einem Gegner zu landen. */
export function winProbability(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400));
}

/**
 * Paarweise Anpassung: Jeder Gegner ist ein Zweikampf, gewonnen, wenn der Mensch vor ihm liegt;
 * ein geteilter Platz zählt halb. Der Faktor wird auf die Gegner verteilt, damit eine Partie zu
 * sechst nicht mehr zählt als zu zweit.
 */
export function updateRating(
  current: PlayerRating,
  score: GameScore,
  opponentRating: number,
): PlayerRating {
  const opponents = score.places.length - 1;
  const own = score.places[HUMAN] ?? 0;
  const k = (current.games < PROVISIONAL_GAMES ? 2 * GAME_K : GAME_K) / opponents;
  const expected = winProbability(current.rating, opponentRating);
  let change = 0;
  score.places.forEach((place, player) => {
    if (player === HUMAN) return;
    const won = own < place ? 1 : own === place ? 0.5 : 0;
    change += k * (won - expected);
  });
  return { rating: current.rating + change, games: current.games + 1 };
}

function binomial(n: number, k: number, p: number): number {
  let coefficient = 1;
  for (let i = 1; i <= k; i++) coefficient = (coefficient * (n - k + i)) / i;
  return coefficient * p ** k * (1 - p) ** (n - k);
}

/**
 * Erwartete Platzierungspunkte gegen einen Tisch aus lauter Gegnern derselben Wertung. Modell: Jeder
 * Zweikampf ist unabhängig; wer k Gegner schlägt, landet auf Platz n − k.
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

/** Die Leiter-Sprosse, gegen die der Mensch im Schnitt etwa 0 Platzierungspunkte erwartet. */
export function chooseOpponent(
  ladder: readonly BotProfile[],
  rating: number,
  playerCount: number,
): BotProfile {
  const gap = (profile: BotProfile): number =>
    Math.abs(expectedPlacementPoints(rating, profile.rating ?? 0, playerCount));
  const [first, ...rest] = ladder;
  if (first === undefined) throw new Error('Die Leiter ist leer');
  return rest.reduce((best, profile) => (gap(profile) < gap(best) ? profile : best), first);
}

/** Feste Stufe mit der nächstliegenden Wertung, für die Anzeige „etwa Stark“. */
export function nearestLevel(levels: readonly Level[], rating: number): Level | undefined {
  const distance = (level: Level): number => Math.abs((level.profile.rating ?? 0) - rating);
  return [...levels].sort((a, b) => distance(a) - distance(b))[0];
}

/** Startwert: die Wertung der Stufe „Mittel“. Die Mitte der Leiter wäre für Neulinge zu hoch. */
export function initialRating(levels: readonly Level[]): PlayerRating {
  const middle = levels.find((l) => l.key === 'mittel') ?? levels[0];
  return { rating: middle?.profile.rating ?? 1500, games: 0 };
}

export function parseRating(data: unknown): PlayerRating | null {
  const rating = data as Partial<PlayerRating> | null;
  return typeof rating?.rating === 'number' && typeof rating.games === 'number'
    ? { rating: rating.rating, games: rating.games }
    : null;
}
