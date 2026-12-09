import { describe, expect, it } from 'vitest';
import { applyAction } from './apply.ts';
import { CATEGORIES } from './categories.ts';
import { legalActions } from './legal.ts';
import { at } from './list.ts';
import { createRng } from '@spieltisch/core';
import { RULES, type RuleOptions } from './rules.ts';
import { scoreGame } from './scoring.ts';
import { startGame } from './setup.ts';
import { openCategories, sheetTotals } from './sheet.ts';
import type { GameState } from './state.ts';

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

/** Nach jedem Zug: kein Feld überschrieben und alle Summen stimmen. */
function expectConsistent(before: GameState, after: GameState): void {
  after.sheets.forEach((sheet, player) => {
    for (const category of CATEGORIES) {
      const old = at(before.sheets, player).scores[category];
      if (old !== null) expect(sheet.scores[category]).toBe(old);
    }
    const totals = sheetTotals(sheet, after.rules);
    const entries = sum(CATEGORIES.map((c) => sheet.scores[c] ?? 0));
    expect(totals.total).toBe(entries + totals.upperBonus + sheet.extraBonus);
    expect(totals.total).toBe(totals.upper + totals.lower);
  });
}

function playRandomGame(playerCount: number, seed: number, rules: RuleOptions = RULES) {
  const rng = createRng(seed);
  let state = startGame({ playerCount, rules }, rng);
  const turns = new Array<number>(playerCount).fill(0);
  while (state.phase.kind !== 'gameOver') {
    const legal = legalActions(state);
    expect(legal.length).toBeGreaterThan(0);
    const action = at(legal, rng.nextInt(legal.length));
    const next = applyAction(state, action, rng).state;
    if (action.type === 'score') {
      const player = state.current;
      turns[player] = at(turns, player) + 1;
      // Genau ein Feld mehr belegt, und zwar das gewählte.
      expect(openCategories(at(next.sheets, player))).toHaveLength(13 - at(turns, player));
      expectConsistent(state, next);
    }
    state = next;
  }
  return { state, turns };
}

describe('Partien mit Zufallszügen', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    'enden mit %i Spielern über 1000 Seeds nach genau 13 Zügen je Spieler',
    (playerCount) => {
      for (let seed = 1; seed <= 1000; seed++) {
        const { state, turns } = playRandomGame(playerCount, seed);
        expect(turns).toEqual(new Array<number>(playerCount).fill(13));
        expect(sum(scoreGame(state).placementPoints)).toBeCloseTo(0);
      }
    },
    120_000,
  );

  it('laufen auch mit Zusatzbonus, Joker und Losentscheid durch', () => {
    const rules: RuleOptions = { ...RULES, extraKniffelBonus: true, joker: true, ties: 'lot' };
    for (let seed = 1; seed <= 300; seed++) {
      const { state } = playRandomGame(1 + (seed % 6), seed, rules);
      expect(sum(scoreGame(state, createRng(seed)).placementPoints)).toBe(0);
    }
  }, 60_000);

  it('sind bei gleichem Seed identisch', () => {
    expect(playRandomGame(4, 77)).toEqual(playRandomGame(4, 77));
  });
});
