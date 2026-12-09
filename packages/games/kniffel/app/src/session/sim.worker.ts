// Web Worker: rechnet Pakete einer Simulation mit demselben Code wie das Labor.
import { decodeTable, type ValueTable } from '@kniffel/bots';
import { RULES } from '@kniffel/engine';
import { runChunk } from '@kniffel/sim';
import type { PoolRequest } from './sim-pool.ts';

let table: ValueTable | null = null;

addEventListener('message', (event: MessageEvent<PoolRequest | { table: ArrayBuffer }>) => {
  const message = event.data;
  if ('table' in message) {
    table = decodeTable(message.table, RULES);
    return;
  }
  postMessage({ index: message.index, tally: runChunk(message.task, table) });
});
