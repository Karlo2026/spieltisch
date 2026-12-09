import { createRng } from '@spieltisch/core';
import { testGame, type TestProfile } from '@spieltisch/core/test-game';
import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, runChunk, splitIntoChunks } from './chunk.ts';
import { seatsForGame } from './line-up.ts';
import { simulation, tournament } from './run.ts';

const entrant = (id: string, greed: number) => ({
  id,
  profile: { id, greed } satisfies TestProfile,
});
const careful = entrant('vorsichtig', 0);
const greedy = entrant('gierig', 1);

describe('Pakete', () => {
  it('haben höchstens 100 Partien und eigene Seeds, unabhängig von der Gesamtzahl', () => {
    const plan = { kind: 'fixed' as const, seats: [0, 1] };
    const chunks = splitIntoChunks({ entrants: [careful, greedy], plan }, CHUNK_SIZE * 2 + 7, 1);
    expect(chunks.map((c) => c.games)).toEqual([CHUNK_SIZE, CHUNK_SIZE, 7]);
    expect(new Set(chunks.map((c) => c.seed)).size).toBe(3);
    expect(splitIntoChunks({ entrants: [careful, greedy], plan }, 10, 1)[0]?.seed).toBe(
      chunks[0]?.seed,
    );
  });

  it('ergeben bei gleichem Seed dasselbe und bei anderem etwas anderes', () => {
    const task = (seed: number) => ({
      entrants: [careful, greedy],
      plan: { kind: 'fixed' as const, seats: [0, 1, 0] },
      games: 50,
      seed,
    });
    const first = runChunk(testGame, task(3), null);
    expect(first.games).toBe(50);
    expect(runChunk(testGame, task(3), null)).toEqual(first);
    expect(runChunk(testGame, task(4), null)).not.toEqual(first);
  });
});

describe('Läufe', () => {
  it('fassen gleiche Teilnehmer zusammen und verwenden alle Pakete', () => {
    const run = simulation(testGame, [careful, greedy, careful], 250, 2);
    expect(run.tasks).toHaveLength(3);
    const result = run.finish(run.tasks.map((task) => runChunk(testGame, task, null)));
    expect(result).toMatchObject({
      command: 'simulate',
      games: 250,
      ids: ['vorsichtig', 'gierig'],
    });
    expect(Object.keys(result)).toEqual(['command', 'options', 'games', 'ids']);
  });

  it('liefern im Turnier eine Elo-Wertung am Ende des Ergebnisses', () => {
    const run = tournament(testGame, [careful, greedy], 2, 400, 3);
    const result = run.finish(run.tasks.map((task) => runChunk(testGame, task, null)));
    expect(Object.keys(result)).toEqual(['command', 'options', 'games', 'ids', 'elo']);
    expect(Object.keys(result.elo ?? {})).toEqual(['vorsichtig', 'gierig']);
  });

  it('prüfen Spielerzahl und Teilnehmer gegen die Grenzen des Spiels', () => {
    expect(() => simulation(testGame, [careful], 1, 1)).toThrow('zwischen 2 und 4');
    expect(() => simulation(testGame, [], 1, 1)).toThrow();
    expect(() => tournament(testGame, [careful], 2, 1, 1)).toThrow('mindestens zwei');
    expect(() => tournament(testGame, [careful, greedy], 5, 1, 1)).toThrow('zwischen 2 und 4');
  });
});

describe('Besetzung', () => {
  it('lost bei genug Teilnehmern jede Partie verschiedene aus', () => {
    const rng = createRng(5);
    const plan = { kind: 'rotating' as const, entrantCount: 6, playerCount: 4 };
    const tables = Array.from({ length: 50 }, () => seatsForGame(plan, rng));
    for (const seats of tables) expect(new Set(seats).size).toBe(4);
    expect(new Set(tables.map((t) => t.join())).size).toBeGreaterThan(10);
  });

  it('setzt bei zu wenigen Teilnehmern jeden mindestens einmal ein', () => {
    const seats = seatsForGame({ kind: 'rotating', entrantCount: 2, playerCount: 5 }, createRng(6));
    expect(seats).toHaveLength(5);
    expect(new Set(seats)).toEqual(new Set([0, 1]));
  });
});
