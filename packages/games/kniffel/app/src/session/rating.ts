import type { BotProfile, Level } from '@kniffel/bots';
import type { GameScore } from '@kniffel/engine';
import { chooseRung, nearestRated, updateRating as updatePlayerRating } from '@spieltisch/core';
import { HUMAN } from './match.ts';

export { expectedPlacementPoints, winProbability } from '@spieltisch/core';

/**
 * Elo-Wertung des Menschen, auf derselben Skala wie die im Labor gemessenen Bot-Wertungen
 * (400 Punkte Abstand ≙ 10:1 im Zweikampf). Sie wird nach jeder Partie fortgeschrieben und als
 * `{ rating, games }` gespeichert; im Kern heißt `games` `played`.
 */
export interface PlayerRating {
  readonly rating: number;
  readonly games: number;
}

export function updateRating(
  current: PlayerRating,
  score: GameScore,
  opponentRating: number,
): PlayerRating {
  const core = { rating: current.rating, played: current.games };
  const next = updatePlayerRating(core, score.places, HUMAN, opponentRating);
  return { rating: next.rating, games: next.played };
}

/** Die Leiter-Sprosse, gegen die der Mensch im Schnitt etwa 0 Platzierungspunkte erwartet. */
export function chooseOpponent(
  ladder: readonly BotProfile[],
  rating: number,
  playerCount: number,
): BotProfile {
  return chooseRung(ladder, rating, playerCount);
}

/** Feste Stufe mit der nächstliegenden Wertung, für die Anzeige „etwa Stark“. */
export function nearestLevel(levels: readonly Level[], rating: number): Level | undefined {
  return nearestRated(levels, rating, (level) => level.profile.rating);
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
