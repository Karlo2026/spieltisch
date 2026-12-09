import type { ValueTable } from '@kniffel/bots';
import { createRng } from '@spieltisch/core';
import { chooseFirstStarter } from '@kniffel/engine';
import { botFor, type Entrant } from './entrant.ts';
import { playerCountOf, seatsForGame, type SeatPlan } from './line-up.ts';
import { playAndCount } from './play.ts';
import { emptyTally, type Tally } from './tally.ts';

/** Feste Paketgröße: So hängt das Ergebnis nur vom Seed ab, nicht von der Zahl der Worker. */
const CHUNK_SIZE = 100;

/** Ein unabhängig ausführbares Arbeitspaket. Reine Daten, damit es an einen Worker geht. */
export interface ChunkTask {
  readonly entrants: readonly Entrant[];
  readonly plan: SeatPlan;
  readonly games: number;
  readonly seed: number;
}

/**
 * Spielt die Partien eines Pakets; das Ergebnis hängt nur vom Paket ab. Die Tabelle für den
 * OptimalBot reicht der Aufrufer herein, damit nicht jedes Paket 1 MB mitschleppt.
 */
export function runChunk(task: ChunkTask, table: ValueTable | null = null): Tally {
  const rng = createRng(task.seed);
  const playerCount = playerCountOf(task.plan);
  const bots = task.entrants.map((entrant) => botFor(entrant, table));
  const tally = emptyTally(task.entrants.length);
  const first = chooseFirstStarter(playerCount, rng);
  for (let game = 0; game < task.games; game++) {
    const seats = seatsForGame(task.plan, rng);
    const seated = seats.map((entrant) => {
      const bot = bots[entrant];
      if (bot === undefined) throw new Error(`Unbekannter Teilnehmer ${String(entrant)}`);
      return bot;
    });
    // Wer anfängt, wechselt von Partie zu Partie.
    playAndCount(tally, seats, seated, (first + game) % playerCount, rng);
  }
  return tally;
}

/** Leitet aus dem Lauf-Seed einen eigenen Seed je Paket ab. */
function chunkSeed(seed: number, index: number): number {
  return createRng(seed ^ Math.imul(index + 1, 0x9e3779b1)).nextInt(2 ** 31);
}

export function splitIntoChunks(
  base: Pick<ChunkTask, 'entrants' | 'plan'>,
  totalGames: number,
  seed: number,
): ChunkTask[] {
  const count = Math.ceil(totalGames / CHUNK_SIZE);
  return Array.from({ length: count }, (_, index) => ({
    ...base,
    games: Math.min(CHUNK_SIZE, totalGames - index * CHUNK_SIZE),
    seed: chunkSeed(seed, index),
  }));
}
