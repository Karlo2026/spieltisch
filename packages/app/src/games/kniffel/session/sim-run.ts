import {
  BUILTIN_IDS,
  kniffelGame,
  type BotProfile,
  type KniffelSummary,
  type Level,
  type RunResult,
  type Tally,
} from '@kniffel/bots';
import type { Entrant } from '@spieltisch/core';
import { simulation, type Run } from '@spieltisch/sim';
import { runInWorkers, type WorkerLike } from './sim-pool.ts';

export const GAME_COUNTS = [1000, 10_000, 100_000] as const;
export const BUILTIN_CHOICES = ['zufall', 'gierig'] as const;

/** Was auf der Simulationsseite eingestellt ist; ein Platz ist eine Stufe oder ein Standard-Bot. */
export interface SimSettings {
  /** Je Platz die ID eines Teilnehmers: Profil-ID einer Stufe oder `zufall`/`gierig`. */
  readonly seats: readonly string[];
  readonly games: number;
  readonly seed: number;
}

/** Ein gespeichertes Ergebnis samt Einstellungen. */
export interface SimRecord {
  readonly settings: SimSettings;
  readonly result: RunResult;
}

function entrantFor(id: string, levels: readonly Level[]): Entrant<BotProfile> {
  const level = levels.find((l) => l.profile.id === id);
  if (level) return { id, profile: level.profile };
  if (!BUILTIN_IDS.some((builtin) => builtin === id))
    throw new Error(`Unbekannter Teilnehmer: ${id}`);
  return { id, profile: null };
}

/** Derselbe Lauf wie `npm run lab -- kniffel simulate --seats … --games … --seed …`. */
export function buildRun(
  settings: SimSettings,
  levels: readonly Level[],
): Run<BotProfile, Tally, KniffelSummary> {
  const seats = settings.seats.map((id) => entrantFor(id, levels));
  return simulation(kniffelGame, seats, settings.games, settings.seed);
}

/** Wie viele Worker sinnvoll sind: einer weniger als Kerne, damit die Oberfläche flüssig bleibt. */
export function workerCount(cores: number): number {
  return Math.max(1, Math.min(6, cores - 1));
}

function spawnSimWorker(table: ArrayBuffer): () => WorkerLike {
  return () => {
    const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
    worker.postMessage({ table });
    return worker as unknown as WorkerLike;
  };
}

export function runSimulation(
  settings: SimSettings,
  levels: readonly Level[],
  table: ArrayBuffer,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<RunResult> {
  return runInWorkers(
    buildRun(settings, levels),
    spawnSimWorker(table),
    workerCount(navigator.hardwareConcurrency),
    onProgress,
    signal,
  );
}

/** Ein Seed aus der Eingabe; leer heißt „ziehen“. `null`: ungültige Eingabe. */
export function parseSeed(text: string, draw: () => number): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return draw();
  const seed = Number(trimmed);
  return Number.isInteger(seed) && seed >= 1 && seed < 2 ** 31 ? seed : null;
}
