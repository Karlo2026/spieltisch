import { emptyTally, summarize, toCsv, toMarkdown } from '@kniffel/bots';
import { CATEGORIES } from '@kniffel/engine';
import { runChunk, splitIntoChunks } from '@spieltisch/sim';
import { kniffelGame } from '@kniffel/bots';
import { describe, expect, it } from 'vitest';
import { loadEntrant } from './profile-store.ts';
import { simulation, tournament, type Entrant } from './runner.ts';

const builtin = (id: string): Entrant => loadEntrant(id);
const random = builtin('zufall');
const greedy = builtin('gierig');
const compute = (run: ReturnType<typeof simulation>) =>
  run.finish(run.tasks.map((task) => runChunk(kniffelGame, task, null)));
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

describe('Pakete', () => {
  it('haben höchstens 100 Partien und eigene Seeds', () => {
    const tasks = splitIntoChunks(
      { entrants: [random], plan: { kind: 'fixed', seats: [0] } },
      250,
      1,
    );
    expect(tasks.map((t) => t.games)).toEqual([100, 100, 50]);
    expect(new Set(tasks.map((t) => t.seed)).size).toBe(3);
  });

  it('ergeben bei gleichem Seed dasselbe', () => {
    const run = () => compute(simulation([greedy, random], 150, 5));
    expect(run()).toEqual(run());
    expect(run()).not.toEqual(compute(simulation([greedy, random], 150, 6)));
  });
});

describe('Statistik', () => {
  const result = compute(simulation([greedy, random, greedy], 300, 2));

  it('fasst gleiche Teilnehmer zusammen', () => {
    expect(result.games).toBe(300);
    expect(result.entrants.map((e) => [e.id, e.games])).toEqual([
      ['gierig', 600],
      ['zufall', 300],
    ]);
  });

  it('ist in sich stimmig: Runden und Felder ergeben die Endsumme', () => {
    for (const e of result.entrants) {
      const bonus = e.bonusRate * 35;
      expect(sum(e.rounds)).toBeCloseTo(e.score.mean);
      expect(sum(e.fields.map((f) => f.mean)) + bonus).toBeCloseTo(e.score.mean);
      expect(sum(e.score.distribution.map((b) => b.games))).toBe(e.games);
      for (const shares of e.fieldByRound) expect(sum(shares)).toBeCloseTo(1);
      CATEGORIES.forEach((_, field) => {
        expect(sum(e.fieldByRound.map((shares) => shares[field] ?? 0))).toBeCloseTo(1);
      });
    }
  });

  it('liefert Median, Streuung und Grenzen aus dem Histogramm', () => {
    const tally = emptyTally(1).entrants[0];
    if (tally === undefined) throw new Error();
    tally.games = 4;
    tally.totals = Array.from({ length: 31 }, (_, v) => ([10, 20, 21, 30].includes(v) ? 1 : 0));
    const { score } = summarize('x', tally);
    expect(score).toMatchObject({ mean: 20.25, median: 20.5, min: 10, max: 30 });
    expect(score.deviation).toBeCloseTo(8.18, 2);
    expect(score.distribution).toEqual([
      { from: 10, games: 1 },
      { from: 20, games: 2 },
      { from: 30, games: 1 },
    ]);
  });
});

describe('Turnier', () => {
  it('wertet die stärkere Seite höher', () => {
    const result = compute(tournament([random, greedy], 4, 200, 3));
    expect(result.elo?.gierig).toBeGreaterThan(result.elo?.zufall ?? Infinity);
    expect(toCsv(result).trim().split('\n')).toHaveLength(3);
    expect(toMarkdown(result)).toContain('| Kniffel |');
  });

  it('braucht zwei Profile und zwei Spieler', () => {
    expect(() => tournament([random], 4, 1, 1)).toThrow();
    expect(() => tournament([random, greedy], 1, 1, 1)).toThrow();
    expect(() => simulation([], 1, 1)).toThrow();
  });
});
