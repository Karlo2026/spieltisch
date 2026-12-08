// Worker-Einstieg: führt Arbeitspakete aus, bis der Hauptthread ihn beendet.
import { parentPort } from 'node:worker_threads';
import { runChunk, type ChunkTask } from '@kniffel/sim';
import { loadTable } from './table-file.ts';

if (parentPort === null) {
  throw new Error('worker.ts muss als Worker gestartet werden');
}
const port = parentPort;
const table = loadTable();
port.on('message', (task: ChunkTask) => {
  port.postMessage(runChunk(task, table));
});
