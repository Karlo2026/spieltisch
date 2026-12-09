import { createRng, type Entrant, type Rng, type SimKit } from '@spieltisch/core';
import { playerCountOf, seatsForGame, type SeatPlan } from './line-up.ts';

/** Was die Simulation von einem Spiel braucht; jedes `GameModule` erfüllt das. */
export interface Simulatable<Profile, Part, Resources, Summary extends object> {
  readonly minPlayers: number;
  readonly maxPlayers: number;
  chooseFirst(playerCount: number, rng: Rng): number;
  readonly sim: SimKit<Profile, Part, Resources, Summary>;
}

/** Feste Paketgröße: So hängt das Ergebnis nur vom Seed ab, nicht von der Zahl der Worker. */
export const CHUNK_SIZE = 100;

/** Ein unabhängig ausführbares Arbeitspaket. Reine Daten, damit es an einen Worker geht. */
export interface ChunkTask<Profile> {
  readonly entrants: readonly Entrant<Profile>[];
  readonly plan: SeatPlan;
  readonly games: number;
  readonly seed: number;
}

/**
 * Spielt die Partien eines Pakets; das Ergebnis hängt nur vom Paket ab. Was die Bots brauchen
 * (bei Kniffel die Tabelle des OptimalBot), reicht der Aufrufer herein, damit nicht jedes Paket
 * es neu lädt.
 */
export function runChunk<Profile, Part, Resources, Summary extends object>(
  game: Simulatable<Profile, Part, Resources, Summary>,
  task: ChunkTask<Profile>,
  resources: Resources,
): Part {
  const rng = createRng(task.seed);
  const playerCount = playerCountOf(task.plan);
  const play = game.sim.prepare(task.entrants, resources);
  const part = game.sim.empty(task.entrants.length);
  const first = game.chooseFirst(playerCount, rng);
  for (let index = 0; index < task.games; index++) {
    const seats = seatsForGame(task.plan, rng);
    // Wer anfängt, wechselt von Partie zu Partie.
    play(part, seats, (first + index) % playerCount, rng);
  }
  return part;
}

/** Leitet aus dem Lauf-Seed einen eigenen Seed je Paket ab. */
function chunkSeed(seed: number, index: number): number {
  return createRng(seed ^ Math.imul(index + 1, 0x9e3779b1)).nextInt(2 ** 31);
}

export function splitIntoChunks<Profile>(
  base: Pick<ChunkTask<Profile>, 'entrants' | 'plan'>,
  totalGames: number,
  seed: number,
): ChunkTask<Profile>[] {
  const count = Math.ceil(totalGames / CHUNK_SIZE);
  return Array.from({ length: count }, (_, index) => ({
    ...base,
    games: Math.min(CHUNK_SIZE, totalGames - index * CHUNK_SIZE),
    seed: chunkSeed(seed, index),
  }));
}
