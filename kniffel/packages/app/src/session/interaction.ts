import {
  DICE_COUNT,
  possibleEntries,
  ROLLS_PER_TURN,
  type Action,
  type Category,
  type Entry,
  type GameState,
} from '@kniffel/engine';
import { HUMAN } from './match.ts';

/** Was der Mensch angetippt, aber noch nicht ausgeführt hat. */
export interface Selection {
  readonly held: readonly boolean[];
  readonly field: Category | null;
}

export const NOTHING: Selection = {
  held: new Array<boolean>(DICE_COUNT).fill(false),
  field: null,
};

/** Ist der Mensch dran und darf gerade tippen? `busy`: Eine Animation läuft. */
const active = (state: GameState, busy: boolean): boolean =>
  !busy && state.phase.kind !== 'gameOver' && state.current === HUMAN;

export function canHold(state: GameState, busy: boolean): boolean {
  return active(state, busy) && state.dice !== null && state.rolls < ROLLS_PER_TURN;
}

/** Felder mit möglicher Punktzahl, die der Mensch jetzt antippen kann. */
export function openEntries(state: GameState, busy: boolean): readonly Entry[] {
  const sheet = state.sheets[HUMAN];
  if (!active(state, busy) || state.dice === null || sheet === undefined) return [];
  return possibleEntries(sheet, state.dice, state.rules);
}

export function tapDie(state: GameState, selection: Selection, index: number): Selection {
  if (!canHold(state, false)) return selection;
  return { field: null, held: selection.held.map((h, i) => (i === index ? !h : h)) };
}

/** Erster Tipp wählt aus, ein zweiter auf dasselbe Feld trägt ein. */
export function tapField(
  state: GameState,
  selection: Selection,
  category: Category,
): { selection: Selection; action: Action | null } {
  if (!openEntries(state, false).some((e) => e.category === category)) {
    return { selection, action: null };
  }
  return selection.field === category
    ? { selection, action: { type: 'score', category } }
    : { selection: { ...selection, field: category }, action: null };
}

/** Der eine Knopf unten. `action: null` heißt ausgegraut. */
export type MainButton =
  | { readonly kind: 'roll'; readonly left: number; readonly action: Action | null }
  | { readonly kind: 'score' | 'strike'; readonly action: Action };

export function mainButton(state: GameState, selection: Selection, busy: boolean): MainButton {
  const entry = openEntries(state, busy).find((e) => e.category === selection.field);
  if (entry !== undefined) {
    return {
      kind: entry.points === 0 ? 'strike' : 'score',
      action: { type: 'score', category: entry.category },
    };
  }
  const left = ROLLS_PER_TURN - state.rolls;
  // Vor dem ersten Wurf gibt es nichts zu halten; danach muss mindestens ein Würfel neu fallen.
  const held = state.dice === null ? NOTHING.held : selection.held;
  const may = active(state, busy) && left > 0 && held.includes(false);
  return { kind: 'roll', left, action: may ? { type: 'roll', held } : null };
}
