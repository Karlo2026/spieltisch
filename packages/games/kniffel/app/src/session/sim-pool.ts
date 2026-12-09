import type { BotProfile, KniffelSummary, RunResult, Tally } from '@kniffel/bots';
import type { ChunkTask, Run } from '@spieltisch/sim';

/** Das, was der Pool von einem Worker braucht; `Worker` im Browser erfüllt es. */
export interface WorkerLike {
  postMessage(message: PoolRequest): void;
  terminate(): void;
  onmessage: ((event: { data: PoolResponse }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface PoolRequest {
  readonly index: number;
  readonly task: ChunkTask<BotProfile>;
}
export interface PoolResponse {
  readonly index: number;
  readonly tally: Tally;
}

/**
 * Verteilt die Pakete eines Laufs auf mehrere Worker und setzt die Ergebnisse in Paketreihenfolge
 * zusammen. Weil jedes Paket seinen eigenen Seed hat, hängt das Ergebnis nicht von der Zahl der
 * Worker ab: Es ist dasselbe wie im Labor.
 */
export function runInWorkers(
  run: Run<BotProfile, Tally, KniffelSummary>,
  spawn: () => WorkerLike,
  workerCount: number,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<RunResult> {
  const { tasks } = run;
  return new Promise((resolve, reject) => {
    const workers = Array.from({ length: Math.max(1, Math.min(workerCount, tasks.length)) }, spawn);
    const results: Tally[] = [];
    let next = 0;
    let done = 0;

    const stop = (): void => {
      for (const worker of workers) worker.terminate();
      signal.removeEventListener('abort', onAbort);
    };
    const onAbort = (): void => {
      stop();
      reject(new DOMException('Abgebrochen', 'AbortError'));
    };
    const fail = (error: unknown): void => {
      stop();
      reject(error instanceof Error ? error : new Error('Ein Worker ist ausgefallen'));
    };
    const feed = (worker: WorkerLike): void => {
      const task = tasks[next];
      if (task === undefined) return;
      worker.postMessage({ index: next++, task });
    };

    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort);
    for (const worker of workers) {
      worker.onerror = fail;
      worker.onmessage = ({ data }) => {
        results[data.index] = data.tally;
        onProgress(++done, tasks.length);
        if (done === tasks.length) {
          stop();
          resolve(run.finish(results));
        } else {
          feed(worker);
        }
      };
      feed(worker);
    }
  });
}
