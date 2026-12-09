import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { runChunk, type ChunkTask, type Run, type RunResult, type Tally } from '@kniffel/sim';
import { loadTable } from './table-file.ts';

export const DEFAULT_WORKERS = availableParallelism();

/** Worker bleiben zwischen Aufrufen bestehen, weil jeder Start TypeScript neu lädt (`tune`). */
let pool: Worker[] = [];

function workersFor(count: number): Worker[] {
  while (pool.length < count) {
    pool.push(new Worker(new URL('./worker.ts', import.meta.url)));
  }
  return pool.slice(0, count);
}

/** Beendet alle Worker; danach kann der Prozess sich beenden. */
export async function closeWorkers(): Promise<void> {
  const closing = pool;
  pool = [];
  await Promise.all(closing.map((worker) => worker.terminate()));
}

/** Ein Worker arbeitet Pakete ab, solange die gemeinsame Warteschlange etwas hat. */
function drainQueue(
  worker: Worker,
  next: () => number | null,
  tasks: readonly ChunkTask[],
  results: Tally[],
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
      worker.once('message', (tally: Tally) => {
        results[index] = tally;
        sendNext();
      });
      worker.postMessage(tasks[index]);
    };
    worker.on('error', onError);
    sendNext();
  });
}

/** Rechnet alle Pakete eines Laufs; das Ergebnis ist unabhängig von der Worker-Zahl. */
export async function execute(run: Run, workers: number): Promise<RunResult> {
  const { tasks } = run;
  if (workers <= 1) {
    const table = loadTable();
    return run.finish(tasks.map((task) => runChunk(task, table)));
  }
  const results: Tally[] = [];
  let cursor = 0;
  const next = (): number | null => (cursor < tasks.length ? cursor++ : null);
  await Promise.all(
    workersFor(Math.min(workers, tasks.length)).map((w) => drainQueue(w, next, tasks, results)),
  );
  return run.finish(results);
}
