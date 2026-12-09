import { fitElo, type Entrant } from '@spieltisch/core';
import { splitIntoChunks, type ChunkTask, type Simulatable } from './chunk.ts';

/**
 * Alles, was ein Lauf festhält: `command` und `options`, dann die Felder des Spiels, bei einem
 * Turnier am Ende `elo`. Ohne Laufzeit, damit gleicher Seed gleiche Dateien ergibt.
 */
export type RunResult<Summary extends object> = {
  readonly command: 'simulate' | 'tournament';
  readonly options: Readonly<Record<string, unknown>>;
} & Summary & {
    /** Elo je Teilnehmer, nur beim Turnier. */
    readonly elo?: Readonly<Record<string, number>>;
  };

/**
 * Ein vorbereiteter Lauf: erst die Pakete rechnen (Reihenfolge egal), dann `finish` mit den
 * Ergebnissen in Paketreihenfolge. Labor und App unterscheiden sich nur im Rechnen dazwischen.
 */
export interface Run<Profile, Part, Summary extends object> {
  readonly tasks: readonly ChunkTask<Profile>[];
  finish(parts: readonly Part[]): RunResult<Summary>;
}

function assertPlayerCount(
  game: Pick<Simulatable<never, never, never, object>, 'minPlayers' | 'maxPlayers'>,
  count: number,
): void {
  if (!Number.isInteger(count) || count < game.minPlayers || count > game.maxPlayers) {
    throw new Error(
      `Spielerzahl muss zwischen ${String(game.minPlayers)} und ${String(game.maxPlayers)} liegen`,
    );
  }
}

function total<Profile, Part, Resources, Summary extends object>(
  game: Simulatable<Profile, Part, Resources, Summary>,
  entrantCount: number,
  parts: readonly Part[],
): Part {
  return parts.reduce((sum, part) => game.sim.merge(sum, part), game.sim.empty(entrantCount));
}

/**
 * Feste Besetzung, ein Platz je Eintrag in `seats`. Mehrfachnennung ist erlaubt, etwa
 * „basis,basis,zufall,zufall“; gleiche Teilnehmer werden zusammen ausgewertet.
 */
export function simulation<Profile, Part, Resources, Summary extends object>(
  game: Simulatable<Profile, Part, Resources, Summary>,
  seats: readonly Entrant<Profile>[],
  games: number,
  seed: number,
): Run<Profile, Part, Summary> {
  assertPlayerCount(game, seats.length);
  const entrants = [...new Map(seats.map((e) => [e.id, e])).values()];
  const plan = {
    kind: 'fixed' as const,
    seats: seats.map((s) => entrants.findIndex((e) => e.id === s.id)),
  };
  const ids = entrants.map((e) => e.id);
  return {
    tasks: splitIntoChunks({ entrants, plan }, games, seed),
    finish: (parts) => ({
      command: 'simulate',
      options: { seats: seats.map((s) => s.id), games, seed },
      ...game.sim.summary(total(game, entrants.length, parts), ids),
    }),
  };
}

/** Jede Partie eine neu geloste Besetzung; Ergebnis ist zusätzlich eine Elo-Wertung. */
export function tournament<Profile, Part, Resources, Summary extends object>(
  game: Simulatable<Profile, Part, Resources, Summary>,
  entrants: readonly Entrant<Profile>[],
  playerCount: number,
  games: number,
  seed: number,
): Run<Profile, Part, Summary> {
  assertPlayerCount(game, playerCount);
  if (entrants.length < 2 || playerCount < 2) {
    throw new Error('Ein Turnier braucht mindestens zwei Profile und zwei Spieler');
  }
  const plan = { kind: 'rotating' as const, entrantCount: entrants.length, playerCount };
  const ids = entrants.map((e) => e.id);
  return {
    tasks: splitIntoChunks({ entrants, plan }, games, seed),
    finish(parts) {
      const part = total(game, entrants.length, parts);
      const ratings = fitElo(game.sim.pairWins(part, entrants.length));
      return {
        command: 'tournament',
        options: { profiles: ids, players: playerCount, games, seed },
        ...game.sim.summary(part, ids),
        elo: Object.fromEntries(ids.map((id, i) => [id, Math.round(ratings[i] ?? 0)])),
      };
    },
  };
}
