import { kniffelGame, resultFiles } from '@kniffel/bots';
import { runChunk } from '@spieltisch/sim';
import { describe, expect, it } from 'vitest';
import { runInWorkers, type PoolRequest, type PoolResponse, type WorkerLike } from './sim-pool.ts';
import { buildRun, parseSeed, workerCount, type SimRecord } from './sim-run.ts';
import { addRecord, parseRecords } from './sim-store.ts';

/** Ein Worker, der im selben Thread rechnet, aber wie ein echter erst später antwortet. */
function fakeWorker(log: number[] = []): WorkerLike {
  const worker: WorkerLike = {
    onmessage: null,
    onerror: null,
    terminate: () => undefined,
    postMessage(message: PoolRequest) {
      setTimeout(() => {
        log.push(message.index);
        const response: PoolResponse = {
          index: message.index,
          tally: runChunk(kniffelGame, message.task, null),
        };
        worker.onmessage?.({ data: response });
      }, 0);
    },
  };
  return worker;
}

const settings = { seats: ['zufall', 'gierig'], games: 450, seed: 3 };
const gierig = { id: 'gierig', profile: null };

describe('Worker-Pool', () => {
  it('liefert mit 1 und 4 Workern dieselben Dateien wie die direkte Rechnung', async () => {
    const run = () => buildRun(settings, []);
    const direct = run().finish(run().tasks.map((task) => runChunk(kniffelGame, task, null)));
    for (const count of [1, 4]) {
      const result = await runInWorkers(
        run(),
        fakeWorker,
        count,
        () => undefined,
        new AbortController().signal,
      );
      expect(resultFiles(result)).toEqual(resultFiles(direct));
    }
  });

  it('meldet den Fortschritt bis zum Ende', async () => {
    const seen: number[] = [];
    await runInWorkers(
      buildRun(settings, []),
      fakeWorker,
      2,
      (done, total) => {
        seen.push(done);
        expect(total).toBe(5);
      },
      new AbortController().signal,
    );
    expect(seen).toEqual([1, 2, 3, 4, 5]);
  });

  it('bricht ab und beendet alle Worker', async () => {
    const stopped: number[] = [];
    const controller = new AbortController();
    const spawn = (): WorkerLike => ({
      ...fakeWorker(),
      terminate: () => stopped.push(1),
    });
    const pending = runInWorkers(
      buildRun(settings, []),
      spawn,
      3,
      () => undefined,
      controller.signal,
    );
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(stopped).toHaveLength(3);
    await expect(
      runInWorkers(buildRun(settings, []), spawn, 1, () => undefined, controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('gibt Fehler eines Workers weiter', async () => {
    const spawn = (): WorkerLike => {
      const worker = fakeWorker();
      worker.postMessage = () => {
        setTimeout(() => worker.onerror?.(new Error('kaputt')), 0);
      };
      return worker;
    };
    await expect(
      runInWorkers(buildRun(settings, []), spawn, 1, () => undefined, new AbortController().signal),
    ).rejects.toThrow('kaputt');
  });
});

describe('Einstellungen', () => {
  it('liest den Seed oder zieht einen', () => {
    expect(parseSeed('', () => 42)).toBe(42);
    expect(parseSeed(' 7 ', () => 42)).toBe(7);
    for (const bad of ['0', '-3', '1,5', 'abc', String(2 ** 31)]) {
      expect(parseSeed(bad, () => 42)).toBeNull();
    }
  });

  it('nutzt einen Worker weniger als Kerne, mindestens einen', () => {
    expect([1, 2, 8, 64].map(workerCount)).toEqual([1, 1, 6, 6]);
  });

  it('kennt nur vorhandene Teilnehmer', () => {
    expect(() => buildRun({ ...settings, seats: ['gibtsnicht'] }, [])).toThrow('gibtsnicht');
    expect(gierig.id).toBe('gierig');
  });
});

describe('gespeicherte Ergebnisse', () => {
  it('behalten die letzten fünf, neueste zuerst', () => {
    const record = (seed: number) => ({
      settings: { ...settings, seed },
      result: buildRun({ ...settings, games: 1 }, []).finish([]),
    });
    let records: SimRecord[] = [];
    for (let seed = 1; seed <= 7; seed++) records = addRecord(records, record(seed));
    expect(records.map((r) => r.settings.seed)).toEqual([7, 6, 5, 4, 3]);
    expect(parseRecords('kaputt')).toBeNull();
    expect(parseRecords([{ settings: 1 }, ...records])).toHaveLength(5);
  });
});
