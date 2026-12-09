import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RESULTS_DIR = join(import.meta.dirname, '..', 'results');

/** Schreibt die Dateien eines Laufs in einen eigenen Ordner und liefert dessen Pfad. */
export function writeRunFiles(
  command: string,
  seed: number,
  files: Readonly<Record<string, string>>,
): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const dir = join(RESULTS_DIR, `${command}-seed${String(seed)}-${stamp}`);
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content);
  }
  return dir;
}
