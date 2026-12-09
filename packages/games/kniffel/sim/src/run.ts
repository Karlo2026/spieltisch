import { MAX_PLAYERS, MIN_PLAYERS } from '@kniffel/engine';
import { fitElo } from '@spieltisch/core';
import { splitIntoChunks, type ChunkTask } from './chunk.ts';
import type { Entrant } from './entrant.ts';
import { summarize, type EntrantSummary } from './summary.ts';
import { emptyTally, mergeInto, type Tally } from './tally.ts';

/** Alles, was ein Lauf festhält. Ohne Laufzeit, damit gleicher Seed gleiche Dateien ergibt. */
export interface RunResult {
  readonly command: 'simulate' | 'tournament';
  readonly options: Readonly<Record<string, unknown>>;
  readonly games: number;
  readonly entrants: readonly EntrantSummary[];
  /** Elo je Teilnehmer, nur beim Turnier. */
  readonly elo?: Readonly<Record<string, number>>;
}

/**
 * Ein vorbereiteter Lauf: erst die Pakete rechnen (Reihenfolge egal), dann `finish` mit den
 * Ergebnissen in Paketreihenfolge. Labor und App unterscheiden sich nur im Rechnen dazwischen.
 */
export interface Run {
  readonly tasks: readonly ChunkTask[];
  finish(tallies: readonly Tally[]): RunResult;
}

function assertPlayerCount(playerCount: number): void {
  if (!Number.isInteger(playerCount) || playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    throw new Error(
      `Spielerzahl muss zwischen ${String(MIN_PLAYERS)} und ${String(MAX_PLAYERS)} liegen`,
    );
  }
}

const total = (entrantCount: number, tallies: readonly Tally[]): Tally =>
  tallies.reduce(mergeInto, emptyTally(entrantCount));

/**
 * Feste Besetzung, ein Platz je Eintrag in `seats`. Mehrfachnennung ist erlaubt; gleiche
 * Teilnehmer werden zusammen ausgewertet.
 */
export function simulation(seats: readonly Entrant[], games: number, seed: number): Run {
  assertPlayerCount(seats.length);
  const entrants = [...new Map(seats.map((e) => [e.id, e])).values()];
  const plan = {
    kind: 'fixed' as const,
    seats: seats.map((s) => entrants.findIndex((e) => e.id === s.id)),
  };
  return {
    tasks: splitIntoChunks({ entrants, plan }, games, seed),
    finish(tallies) {
      const tally = total(entrants.length, tallies);
      return {
        command: 'simulate',
        options: { seats: seats.map((s) => s.id), games, seed },
        games: tally.games,
        entrants: tally.entrants.map((t, i) => summarize(entrants[i]?.id ?? '', t)),
      };
    },
  };
}

/** Jede Partie eine neu geloste Besetzung; Ergebnis ist zusätzlich eine Elo-Wertung. */
export function tournament(
  entrants: readonly Entrant[],
  playerCount: number,
  games: number,
  seed: number,
): Run {
  assertPlayerCount(playerCount);
  if (entrants.length < 2 || playerCount < 2) {
    throw new Error('Ein Turnier braucht mindestens zwei Profile und zwei Spieler');
  }
  const plan = { kind: 'rotating' as const, entrantCount: entrants.length, playerCount };
  const ids = entrants.map((e) => e.id);
  return {
    tasks: splitIntoChunks({ entrants, plan }, games, seed),
    finish(tallies) {
      const tally = total(entrants.length, tallies);
      const ratings = fitElo(tally.pairWins);
      return {
        command: 'tournament',
        options: { profiles: ids, players: playerCount, games, seed },
        games: tally.games,
        entrants: tally.entrants.map((t, i) => summarize(ids[i] ?? '', t)),
        elo: Object.fromEntries(ids.map((id, i) => [id, Math.round(ratings[i] ?? 0)])),
      };
    },
  };
}
