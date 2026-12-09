import { createRng } from '@spieltisch/core';
import { resultFiles, simulation, tournament } from '@kniffel/sim';
import { afterAll, describe, expect, it } from 'vitest';
import { closeWorkers, execute } from './parallel.ts';
import { mutateParams } from './param-space.ts';
import { availableProfileIds, loadEntrant } from './profile-store.ts';
import { tuneFiles } from './tune-report.ts';
import { tune } from './tune.ts';

afterAll(closeWorkers);

describe('Profile im Labor', () => {
  it('sind alle gültig', () => {
    for (const id of availableProfileIds()) {
      expect(loadEntrant(id).id).toBe(id);
    }
  });

  it('melden unbekannte Namen mit einer Liste der vorhandenen', () => {
    expect(() => loadEntrant('gibtsnicht')).toThrow(/Vorhanden: .*zufall/);
  });
});

describe('Reproduzierbarkeit', () => {
  const entrants = ['basis', 'gierig', 'zufall'].map(loadEntrant);

  it('liefert mit 1 und 3 Workern byte-gleiche Dateien (simulate)', async () => {
    const run = () => simulation(entrants, 450, 4);
    expect(resultFiles(await execute(run(), 3))).toEqual(resultFiles(await execute(run(), 1)));
  });

  it('liefert mit 1 und 3 Workern byte-gleiche Dateien (tournament)', async () => {
    const run = () => tournament(entrants, 2, 450, 4);
    expect(resultFiles(await execute(run(), 3))).toEqual(resultFiles(await execute(run(), 1)));
  });
});

describe('tune', () => {
  it('mutiert nur in gültigen Grenzen', () => {
    const entrant = loadEntrant('basis');
    if (entrant.kind !== 'profile' || entrant.profile.type !== 'rule') throw new Error();
    const rng = createRng(1);
    let params = entrant.profile.rule;
    for (let i = 0; i < 500; i++) params = mutateParams(params, rng);
    expect(new Set(params.strikeOrder).size).toBe(13);
    expect(params.bonusWeight).toBeGreaterThanOrEqual(0);
    expect(params.bonusWeight).toBeLessThanOrEqual(4);
  });

  it('protokolliert jede Generation und speichert unter neuem Namen', async () => {
    const entrant = loadEntrant('basis');
    if (entrant.kind !== 'profile' || entrant.profile.type !== 'rule') throw new Error();
    const options = { generations: 2, candidates: 2, games: 100, seed: 1, workers: 1 };
    const result = await tune(entrant.profile, options);
    expect(result.history).toHaveLength(2);
    expect(result.tuned.id).toBe('basis-getunt');
    expect(tuneFiles(result, options)['report.md']).toContain('| 2 |');
  });
});
