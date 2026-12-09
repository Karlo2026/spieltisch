import type { RuleOptions } from '@kniffel/engine';
import { stateCount } from './states.ts';

/** Die Werte liegen als 16-Bit-Zahlen in Hundertstelpunkten vor: 1 MB statt 4 MB. */
const SCALE = 100;

export interface ValueTable {
  readonly values: Uint16Array;
  /** Erwartete Endsumme bei perfektem Spiel. */
  readonly expected: number;
}

export function encodeValues(values: Float64Array): Uint16Array {
  return Uint16Array.from(values, (value) => Math.round(value * SCALE));
}

export function decodeTable(buffer: ArrayBufferLike, rules: RuleOptions): ValueTable {
  if (buffer.byteLength !== stateCount(rules) * 2) {
    throw new Error(`Tabelle hat die falsche Größe: ${String(buffer.byteLength)} Bytes`);
  }
  const values = new Uint16Array(buffer);
  return { values, expected: (values[0] ?? 0) / SCALE };
}

export const tableValue = (table: ValueTable, index: number): number =>
  (table.values[index] ?? 0) / SCALE;
