import { readFileSync } from 'node:fs';
import { encodeValues, solveValues } from '@kniffel/bots';
import { RULES } from '@kniffel/engine';
import { simulation } from '@kniffel/sim';
import { afterAll, describe, expect, it } from 'vitest';
import { analyze, analysisReport } from './analyze.ts';
import { buildAppProfiles } from './export.ts';
import { ladderProfiles } from './ladder.ts';
import { closeWorkers, DEFAULT_WORKERS, execute } from './parallel.ts';
import { loadEntrant } from './profile-store.ts';
import { loadTable, TABLE_PATH } from './table-file.ts';

afterAll(closeWorkers);

describe('Tabelle', () => {
  it('im Repo passt zum Code (sonst: npm run lab -- solve)', () => {
    const fresh = Buffer.from(encodeValues(solveValues(RULES)).buffer);
    expect(readFileSync(TABLE_PATH).equals(fresh)).toBe(true);
  }, 120_000);

  it('sagt die simulierte Ø Endsumme auf 3 Standardfehler voraus', async () => {
    const run = simulation([loadEntrant('optimal')], 20_000, 1);
    const [optimal] = (await execute(run, DEFAULT_WORKERS)).entrants;
    const expected = loadTable()?.expected ?? 0;
    const error = optimal?.score.standardError ?? 0;
    expect(Math.abs((optimal?.score.mean ?? 0) - expected)).toBeLessThan(3 * error);
  }, 120_000);
});

describe('ladder, export, analyze', () => {
  it('schwächt schrittweise und endet beim Ausgangsprofil', () => {
    const entrant = loadEntrant('optimal');
    if (entrant.kind !== 'profile' || entrant.profile.type !== 'optimal') throw new Error();
    const rungs = ladderProfiles(entrant.profile, 4);
    const temperatures = rungs.map((r) => r.temperature);
    expect(temperatures).toEqual([...temperatures].sort((a, b) => b - a));
    expect(rungs.at(-1)).toMatchObject({ temperature: 0, mistakeRate: 0, preferences: {} });
    expect(() => ladderProfiles(entrant.profile as never, 1)).toThrow();
  });

  it('vermisst die Leiter und benennt die Stufen', async () => {
    const { profiles } = await buildAppProfiles(4, 2000, 1, 1);
    expect(profiles.levels.map((l) => l.profile.id)).toEqual([
      'leiter-01',
      'leiter-04',
      'leiter-07',
      'leiter-10',
    ]);
    const ratings = profiles.levels.map((l) => l.profile.rating ?? 0);
    expect(ratings).toEqual([...ratings].sort((a, b) => a - b));
  });

  it('findet beim perfekten Spieler keinen Verlust, beim gierigen viel', () => {
    const perfect = analyze(loadEntrant('optimal'), 20, 1);
    expect(Object.values(perfect.kinds).map((k) => k.count)).toEqual([0, 0, 0, 0]);
    const greedy = analyze(loadEntrant('gierig'), 20, 1);
    expect(greedy.kinds['Falsches Feld'].points).toBeGreaterThan(100);
    expect(analysisReport(greedy)).toContain('statt');
  });
});
