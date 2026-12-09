import { createRng, playMatch } from '@spieltisch/core';
import { describe, expect, it } from 'vitest';
import { blankoGame, botSeatOf } from './game.ts';
import { createRuleBot } from './rule-bot.ts';
import { BASE_PARAMS } from './test-support.ts';

const seats = (count: number, forgetRate: number) =>
  Array.from({ length: count }, () =>
    botSeatOf({ bot: createRuleBot(BASE_PARAMS, 0.1), forgetRate }),
  );

describe('Spielmodul', () => {
  it('spielt Runden zu Ende und wertet sie mit Platzzahlen', () => {
    const rng = createRng(4);
    for (let round = 0; round < 10; round++) {
      const start = blankoGame.start({ playerCount: 4, first: round % 4 }, rng);
      const end = playMatch(blankoGame, start, seats(4, 0.2), rng);
      expect(blankoGame.isOver(end)).toBe(true);
      const score = blankoGame.score(end, rng);
      expect(score.places).toHaveLength(4);
      expect(score.places[score.ranking[0] ?? 0]).toBe(1);
      expect(score.placementPoints.reduce((a, b) => a + b, 0)).toBe(0);
    }
  });

  it('bricht eine Runde ohne Ende nach dem Zuglimit ab', () => {
    const rng = createRng(1);
    const state = blankoGame.start({ playerCount: 2, first: 0 }, rng);
    expect(blankoGame.stalled?.(state)).toBe(false);
    expect(blankoGame.stalled?.({ ...state, turnCount: 1000 })).toBe(true);
  });

  it('erkennt jede erlaubte Aktion wieder, auch nach dem Weg durchs Netz', () => {
    const rng = createRng(3);
    const state = blankoGame.start({ playerCount: 3, first: 0 }, rng);
    for (const action of blankoGame.legalActions(state)) {
      const sent: unknown = JSON.parse(JSON.stringify(action));
      expect(blankoGame.parseAction(sent)).toEqual(action);
    }
    expect(blankoGame.parseAction({ type: 'keep', slot: -1 })).toBeNull();
    expect(blankoGame.parseAction({ type: 'draw', extra: 1 })).toBeNull();
    expect(blankoGame.parseAction('draw')).toBeNull();
  });

  it('prüft Profile aus unbekannten Daten', () => {
    expect(blankoGame.parseProfile({ id: 'x' })).toBeNull();
    expect(blankoGame.builtinIds).toEqual(['zufall']);
  });
});
