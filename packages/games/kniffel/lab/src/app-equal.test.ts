import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseProfileFile } from '@kniffel/bots';
import { resultFiles } from '@kniffel/bots';
import { afterAll, expect, it } from 'vitest';
import { execute, runner, simulation, type Entrant } from './runner.ts';
import { loadEntrant } from './profile-store.ts';

afterAll(() => runner.close());

/**
 * Die App baut ihre Läufe aus `profiles.json`, das Labor aus den Profildateien. Gleicher Seed muss
 * in beiden dieselben Dateien ergeben, sonst stimmen die Zahlen der Simulationsseite nicht.
 */
it('gleicher Seed ergibt in der App-Zusammenstellung dieselben Dateien wie im Labor', async () => {
  const file = join(
    import.meta.dirname,
    '..',
    '..',
    '..',
    '..',
    'app',
    'public',
    'kniffel',
    'profiles.json',
  );
  const { levels } = parseProfileFile(JSON.parse(readFileSync(file, 'utf8')));
  for (const level of levels) {
    const app: Entrant = { id: level.profile.id, profile: level.profile };
    const lab = loadEntrant(level.profile.id);
    const gierig = loadEntrant('gierig');
    const fromApp = await execute(simulation([app, gierig, app], 300, 5), 1);
    const fromLab = await execute(simulation([lab, gierig, lab], 300, 5), 1);
    // Die Wertung im Profil ist nur Beschriftung und gehört nicht ins Ergebnis.
    expect(resultFiles(fromApp)).toEqual(resultFiles(fromLab));
  }
}, 120_000);
