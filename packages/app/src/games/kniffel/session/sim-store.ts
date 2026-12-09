import type { SimRecord } from './sim-run.ts';

const KEEP = 5;

/** Die letzten Ergebnisse, neueste zuerst. */
export function addRecord(records: readonly SimRecord[], record: SimRecord): SimRecord[] {
  return [record, ...records].slice(0, KEEP);
}

export function parseRecords(data: unknown): SimRecord[] | null {
  if (!Array.isArray(data)) return null;
  return (data as Partial<SimRecord>[]).filter(
    (r): r is SimRecord => Array.isArray(r.settings?.seats) && Array.isArray(r.result?.entrants),
  );
}
