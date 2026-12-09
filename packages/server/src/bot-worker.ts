// worker_thread: rechnet Bot-Züge, damit ein langer ISMCTS-Zug nicht alle Räume blockiert.
import { parentPort } from 'node:worker_threads';
import type { BotAnswer, BotJob } from './driver.ts';
import { serverGames } from './games.ts';

if (parentPort === null) throw new Error('bot-worker.ts muss als Worker gestartet werden');
const port = parentPort;
const games = serverGames();
port.on('message', (job: BotJob) => {
  try {
    const driver = games.find((g) => g.id === job.game);
    if (driver === undefined) throw new Error(`Unbekanntes Spiel: ${job.game}`);
    port.postMessage({ id: job.id, action: driver.decide(job) } satisfies BotAnswer);
  } catch (error) {
    // Ein Fehler im Bot darf den Tisch nicht anhalten: dann eben der erste erlaubte Zug.
    console.error(error);
    const fallback = job.legal[0];
    if (fallback !== undefined)
      port.postMessage({ id: job.id, action: fallback } satisfies BotAnswer);
  }
});
