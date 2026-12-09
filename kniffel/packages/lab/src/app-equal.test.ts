import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseProfileFile } from '@kniffel/bots';
import { resultFiles, simulation, type Entrant } from '@kniffel/sim';
import { afterAll, expect, it } from 'vitest';
import { closeWorkers, execute } from './parallel.ts';
import { loadEntrant } from './profile-store.ts';

afterAll(closeWorkers);

/**
 * Die App baut ihre Läufe aus `profiles.json`, das Labor aus den Profildateien. Gleicher Seed muss
 * in beiden dieselben Dateien ergeben, sonst stimmen die Zahlen der Simulationsseite nicht.
 */
it('gleicher Seed ergibt in der App-Zusammenstellung dieselben Dateien wie im Labor', async () => {
  const file = join(import.meta.dirname, '..', '..', 'app', 'public', 'profiles.json');
  const { levels } = parseProfileFile(JSON.parse(readFileSync(file, 'utf8')));
  for (const level of levels) {
    const app: Entrant = { kind: 'profile', id: level.profile.id, profile: level.profile };
    const lab = loadEntrant(level.profile.id);
    const gierig = loadEntrant('gierig');
    const fromApp = await execute(simulation([app, gierig, app], 300, 5), 1);
    const fromLab = await execute(simulation([lab, gierig, lab], 300, 5), 1);
    // Die Wertung im Profil ist nur Beschriftung und gehört nicht ins Ergebnis.
    expect(resultFiles(fromApp)).toEqual(resultFiles(fromLab));
  }
}, 120_000);
