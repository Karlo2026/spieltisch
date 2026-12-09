import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Schreibt die Dateien eines Laufs in einen eigenen Ordner und liefert dessen Pfad. */
export function writeRunFiles(
  resultsDir: string,
  command: string,
  seed: number,
  files: Readonly<Record<string, string>>,
): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const dir = join(resultsDir, `${command}-seed${String(seed)}-${stamp}`);
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

export function positiveInt(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`--${name} braucht eine positive ganze Zahl, nicht „${value}“`);
  }
  return parsed;
}

export const list = (value: string): string[] =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
