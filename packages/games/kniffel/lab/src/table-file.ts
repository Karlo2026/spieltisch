import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { decodeTable, encodeValues, solveValues, type ValueTable } from '@kniffel/bots';
import { RULES } from '@kniffel/engine';

/** Die Tabelle liegt bei der App, damit sie mit ihr ausgeliefert und vorab gecacht wird. */
export const TABLE_PATH = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  '..',
  'app',
  'public',
  'kniffel',
  'optimal.bin',
);

export function loadTable(): ValueTable | null {
  if (!existsSync(TABLE_PATH)) return null;
  // Kopie, weil Node kleine Dateien in einen gemeinsamen, versetzten Puffer legen kann.
  return decodeTable(new Uint8Array(readFileSync(TABLE_PATH)).buffer, RULES);
}

export function solve(): { path: string; expected: number; bytes: number } {
  const encoded = encodeValues(solveValues(RULES));
  mkdirSync(dirname(TABLE_PATH), { recursive: true });
  writeFileSync(TABLE_PATH, encoded);
  const { expected } = decodeTable(encoded.buffer, RULES);
  return { path: TABLE_PATH, expected, bytes: encoded.byteLength };
}
