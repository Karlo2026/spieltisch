import { describe, expect, it } from 'vitest';
import type { Action } from './actions.ts';
import { applyAction } from './apply.ts';
import { CATEGORIES } from './categories.ts';
import { legalActions } from './legal.ts';
import { at } from './list.ts';
import { createRng } from '@spieltisch/core';
import { startGame } from './setup.ts';
import type { GameState } from './state.ts';
import { game, sheet } from './test-support.ts';

const NONE = [false, false, false, false, false];
const roll = (held: boolean[] = NONE): Action => ({ type: 'roll', held });
const rolls = (state: GameState): Action[] => legalActions(state).filter((a) => a.type === 'roll');
const scores = (state: GameState): Action[] =>
  legalActions(state).filter((a) => a.type === 'score');

describe('Zug', () => {
  it('beginnt mit einem Wurf aller Würfel, sonst ist nichts erlaubt (A1)', () => {
    expect(legalActions(game(2))).toEqual([roll()]);
    expect(() =>
      applyAction(game(2), roll([true, false, false, false, false]), createRng(1)),
    ).toThrow();
    expect(() =>
      applyAction(game(2), { type: 'score', category: 'chance' }, createRng(1)),
    ).toThrow();
  });

  it('lässt gehaltene Würfel liegen und beliebig wieder freigeben', () => {
    const rng = createRng(5);
    const first = applyAction(game(1), roll(), rng).state;
    const held = [true, false, true, false, false];
    const second = applyAction(first, roll(held), rng).state;
    expect(at(second.dice ?? [], 0)).toBe(at(first.dice ?? [], 0));
    expect(at(second.dice ?? [], 2)).toBe(at(first.dice ?? [], 2));
    expect(rolls(second)).toContainEqual(roll());
  });

  it('verlangt, dass mindestens ein Würfel neu fällt (A2)', () => {
    const rolled = game(1, { dice: [1, 2, 3, 4, 5], rolls: 1 });
    expect(rolls(rolled)).toHaveLength(31);
    expect(() => applyAction(rolled, roll([true, true, true, true, true]), createRng(1))).toThrow();
  });

  it('erlaubt das Eintragen nach jedem Wurf und verlangt es nach dem dritten', () => {
    for (const count of [1, 2]) {
      const state = game(1, { dice: [1, 2, 3, 4, 5], rolls: count });
      expect(rolls(state).length).toBeGreaterThan(0);
      expect(scores(state)).toHaveLength(13);
    }
    const third = game(1, { dice: [1, 2, 3, 4, 5], rolls: 3 });
    expect(rolls(third)).toEqual([]);
    expect(scores(third)).toHaveLength(13);
  });

  it('erlaubt jedes freie Feld, auch wenn ein anderes Punkte brächte (A3)', () => {
    const state = game(1, { dice: [6, 6, 6, 6, 6], rolls: 1 });
    const result = applyAction(state, { type: 'score', category: 'ones' }, createRng(1));
    expect(result.events).toEqual([{ type: 'struck', player: 0, category: 'ones', extraBonus: 0 }]);
    expect(at(result.state.sheets, 0).scores.ones).toBe(0);
  });

  it('belegt jedes Feld nur einmal', () => {
    const state = game(1, { dice: [1, 2, 3, 4, 5], rolls: 1, sheets: [sheet({ chance: 12 })] });
    expect(scores(state)).toHaveLength(12);
    expect(() => applyAction(state, { type: 'score', category: 'chance' }, createRng(1))).toThrow();
  });

  it('gibt nach dem Eintragen im Uhrzeigersinn weiter (A4)', () => {
    const state = game(3, { current: 2, dice: [2, 2, 3, 4, 5], rolls: 2 });
    const result = applyAction(state, { type: 'score', category: 'twos' }, createRng(1));
    expect(result.state).toMatchObject({ current: 0, dice: null, rolls: 0 });
    expect(result.events).toEqual([
      { type: 'scored', player: 2, category: 'twos', points: 4, extraBonus: 0 },
    ]);
  });

  it('meldet Halten und Würfeln als Ereignisse', () => {
    const state = game(1, { dice: [1, 2, 3, 4, 5], rolls: 1 });
    const held = [false, false, false, false, true];
    const { events } = applyAction(state, roll(held), createRng(1));
    expect(events.map((e) => e.type)).toEqual(['held', 'rolled']);
  });

  it('verändert den Eingabezustand nicht', () => {
    const state = game(2, { dice: [1, 2, 3, 4, 5], rolls: 1 });
    const copy = JSON.stringify(state);
    applyAction(state, { type: 'score', category: 'chance' }, createRng(1));
    expect(JSON.stringify(state)).toBe(copy);
  });

  it('endet, wenn alle Zettel voll sind', () => {
    const almost = sheet(Object.fromEntries(CATEGORIES.slice(0, 12).map((c) => [c, 0])));
    const state = game(1, { dice: [1, 2, 3, 4, 5], rolls: 1, sheets: [almost] });
    const result = applyAction(state, { type: 'score', category: 'chance' }, createRng(1));
    expect(result.state.phase.kind).toBe('gameOver');
    expect(result.events.at(-1)).toEqual({ type: 'gameOver' });
    expect(legalActions(result.state)).toEqual([]);
  });
});

describe('Start', () => {
  it('lässt 1 bis 6 Spieler zu', () => {
    expect(() => startGame({ playerCount: 0 }, createRng(1))).toThrow(RangeError);
    expect(() => startGame({ playerCount: 7 }, createRng(1))).toThrow(RangeError);
    expect(() => startGame({ playerCount: 2, starter: 2 }, createRng(1))).toThrow(RangeError);
    expect(startGame({ playerCount: 6, starter: 5 }, createRng(1)).current).toBe(5);
  });
});
