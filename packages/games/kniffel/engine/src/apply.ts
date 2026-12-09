import { actionKey, type Action, type GameEvent } from './actions.ts';
import type { Category } from './categories.ts';
import { rollDice, type Dice, type Held } from './dice.ts';
import { extraKniffelBonus, possibleEntries } from './entries.ts';
import { legalActions } from './legal.ts';
import { at, replaceAt } from './list.ts';
import type { Rng } from '@spieltisch/core';
import { openCategories, type Sheet } from './sheet.ts';
import { nextPlayer, type GameState } from './state.ts';

export interface ActionResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

function roll(state: GameState, held: Held, rng: Rng): ActionResult {
  const player = state.current;
  const dice = rollDice(state.dice, held, rng);
  const rolls = state.rolls + 1;
  const events: GameEvent[] = [{ type: 'rolled', player, dice, roll: rolls }];
  if (held.includes(true)) {
    events.unshift({ type: 'held', player, held });
  }
  return { state: { ...state, dice, rolls }, events };
}

function score(state: GameState, category: Category, dice: Dice): ActionResult {
  const player = state.current;
  const sheet = at(state.sheets, player);
  const entry = possibleEntries(sheet, dice, state.rules).find((e) => e.category === category);
  if (entry === undefined) {
    throw new Error(`Feld nicht möglich: ${category}`);
  }
  const extraBonus = extraKniffelBonus(sheet, dice, state.rules);
  const filled: Sheet = {
    scores: { ...sheet.scores, [category]: entry.points },
    extraBonus: sheet.extraBonus + extraBonus,
  };
  const sheets = replaceAt(state.sheets, player, filled);
  const over = sheets.every((s) => openCategories(s).length === 0);

  const events: GameEvent[] = [
    entry.points === 0
      ? { type: 'struck', player, category, extraBonus }
      : { type: 'scored', player, category, points: entry.points, extraBonus },
  ];
  if (over) {
    events.push({ type: 'gameOver' });
  }
  return {
    state: {
      ...state,
      sheets,
      current: nextPlayer(player, state.playerCount),
      dice: null,
      rolls: 0,
      phase: { kind: over ? 'gameOver' : 'turn' },
    },
    events,
  };
}

/**
 * Reducer der Engine: liefert einen neuen Zustand und die dabei entstandenen Ereignisse.
 * Der Eingabezustand bleibt unverändert; Zufall kommt nur aus `rng`.
 */
export function applyAction(state: GameState, action: Action, rng: Rng): ActionResult {
  const key = actionKey(action);
  if (!legalActions(state).some((legal) => actionKey(legal) === key)) {
    throw new Error(`Nicht erlaubte Aktion: ${key}`);
  }
  if (action.type === 'roll') {
    return roll(state, action.held, rng);
  }
  if (state.dice === null) {
    throw new Error('Noch nicht gewürfelt');
  }
  return score(state, action.category, state.dice);
}
