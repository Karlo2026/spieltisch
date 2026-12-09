import type { BotProfile, Level } from '@blanko/bots';
import type { RoundScore } from '@blanko/engine';
import {
  chooseRung,
  nearestRated,
  updateRating as updatePlayerRating,
  type PlayerRating as CoreRating,
} from '@spieltisch/core';
import { LOCAL_SEAT } from './session.ts';

export { expectedPlacementPoints, winProbability } from '@spieltisch/core';

/**
 * Elo-Wertung des Menschen für den dynamischen Modus; nur im Einzelspielermodus. Gespeichert wird
 * sie als `{ rating, rounds }` (Schlüssel `blanko.rating.v1`), im Kern heißt `rounds` `played`.
 */
export interface PlayerRating {
  readonly rating: number;
  readonly rounds: number;
}

const fromCore = (r: CoreRating): PlayerRating => ({ rating: r.rating, rounds: r.played });

/** Die Platzzahl je Platz, aus der Rangfolge der Runde (Blanko lost Gleichstände, es gibt keine). */
const placesOf = (score: RoundScore): number[] => {
  const places = score.ranking.map(() => 0);
  score.ranking.forEach((player, place) => {
    places[player] = place;
  });
  return places;
};

export function updateRating(
  current: PlayerRating,
  score: RoundScore,
  opponentRating: number,
): PlayerRating {
  const core = { rating: current.rating, played: current.rounds };
  return fromCore(updatePlayerRating(core, placesOf(score), LOCAL_SEAT, opponentRating));
}

/** Das Leiter-Profil, gegen das der Mensch im Schnitt etwa 0 Platzierungspunkte erwartet. */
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

/**
 * Startwert: die Wertung der Stufe „Mittel“. Die rechnerische Mitte der Leiter läge näher an „Stark“
 * und wäre für Neulinge zu hoch.
 */
export function initialRating(levels: readonly Level[]): PlayerRating {
  const middle = levels.find((l) => l.level === 'mittel') ?? levels[0];
  return { rating: middle?.profile.rating ?? 1500, rounds: 0 };
}

const KEY = 'blanko.rating.v1';

export function loadRating(
  storage: Pick<Storage, 'getItem'>,
  fallback: PlayerRating,
): PlayerRating {
  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? 'null') as Partial<PlayerRating> | null;
    return typeof parsed?.rating === 'number' && typeof parsed.rounds === 'number'
      ? { rating: parsed.rating, rounds: parsed.rounds }
      : fallback;
  } catch {
    return fallback;
  }
}

export function saveRating(storage: Pick<Storage, 'setItem'>, rating: PlayerRating): void {
  try {
    storage.setItem(KEY, JSON.stringify(rating));
  } catch {
    // Ohne Speicher beginnt die Wertung beim nächsten Start neu; das Spiel läuft weiter.
  }
}
