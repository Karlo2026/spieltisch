import { availableParallelism } from 'node:os';
import { parentPort, Worker } from 'node:worker_threads';
import { runChunk, type ChunkTask, type Simulatable } from '../chunk.ts';
import type { Run, RunResult } from '../run.ts';

export const DEFAULT_WORKERS = availableParallelism();

/** Rechnet Pakete eines Spiels, in Worker-Threads oder im eigenen Thread. */
export interface Runner<Profile, Part, Summary extends object> {
  /** Die Teile in Paketreihenfolge; das Ergebnis hängt nicht von der Worker-Zahl ab. */
  runTasks(tasks: readonly ChunkTask<Profile>[], workers: number): Promise<Part[]>;
  execute(run: Run<Profile, Part, Summary>, workers: number): Promise<RunResult<Summary>>;
  /** Beendet alle Worker; danach kann der Prozess sich beenden. */
  close(): Promise<void>;
}

/** Ein Worker arbeitet Pakete der Reihe nach ab, solange die gemeinsame Warteschlange etwas hat. */
function drainQueue<Profile>(
  worker: Worker,
  next: () => number | null,
  tasks: readonly ChunkTask<Profile>[],
  results: unknown[],
): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = (error: unknown): void => {
      reject(error instanceof Error ? error : new Error(String(error)));
    };
    const sendNext = (): void => {
      const index = next();
      if (index === null) {
        worker.off('error', onError);
        resolve();
        return;
      }
      worker.once('message', (part: unknown) => {
        results[index] = part;
        sendNext();
      });
      worker.postMessage(tasks[index]);
    };
    worker.on('error', onError);
    sendNext();
  });
}

/**
 * `workerUrl` ist die Datei, die `serveChunks` aufruft. Die Worker bleiben zwischen Aufrufen
 * bestehen, weil jeder Start TypeScript neu lädt; bei `tune` mit hunderten kurzen Messungen
 * macht das sonst den Großteil der Laufzeit aus. `resources` lädt, was die Bots brauchen.
 */
export function createRunner<Profile, Part, Resources, Summary extends object>(
  game: Simulatable<Profile, Part, Resources, Summary>,
  workerUrl: URL,
  resources: () => Resources,
): Runner<Profile, Part, Summary> {
  let pool: Worker[] = [];
  let local: { value: Resources } | null = null;
  const workersFor = (count: number): Worker[] => {
    while (pool.length < count) pool.push(new Worker(workerUrl));
    return pool.slice(0, count);
  };
  const runTasks = async (
    tasks: readonly ChunkTask<Profile>[],
    workers: number,
  ): Promise<Part[]> => {
    if (workers <= 1) {
      local ??= { value: resources() };
      const loaded = local.value;
      return tasks.map((task) => runChunk(game, task, loaded));
    }
    const results: Part[] = [];
    let cursor = 0;
    const next = (): number | null => (cursor < tasks.length ? cursor++ : null);
    await Promise.all(
      workersFor(Math.min(workers, tasks.length)).map((w) => drainQueue(w, next, tasks, results)),
    );
    return results;
  };
  return {
    runTasks,
    async execute(run, workers) {
      return run.finish(await runTasks(run.tasks, workers));
    },
    async close() {
      const closing = pool;
      pool = [];
      await Promise.all(closing.map((worker) => worker.terminate()));
    },
  };
}

/** Worker-Einstieg: rechnet Pakete, bis der Hauptthread den Worker beendet. */
export function serveChunks<Profile, Part, Resources, Summary extends object>(
  game: Simulatable<Profile, Part, Resources, Summary>,
  resources: () => Resources,
): void {
  if (parentPort === null) throw new Error('Das muss als Worker gestartet werden');
  const port = parentPort;
  const loaded = resources();
  port.on('message', (task: ChunkTask<Profile>) => {
    port.postMessage(runChunk(game, task, loaded));
  });
}
