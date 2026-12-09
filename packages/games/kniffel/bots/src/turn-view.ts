import {
  faceCounts,
  possibleEntries,
  ROLLS_PER_TURN,
  type Dice,
  type Entry,
  type GameState,
  type Sheet,
} from '@kniffel/engine';

/** Was ein Bot nach einem Wurf vor sich hat. */
export interface Turn {
  readonly dice: Dice;
  readonly sheet: Sheet;
  readonly entries: readonly Entry[];
  readonly mayRoll: boolean;
}

/** `null` vor dem ersten Wurf; dann gibt es nur eine erlaubte Aktion. */
export function turnOf(view: GameState): Turn | null {
  const sheet = view.sheets[view.current];
  if (view.dice === null || sheet === undefined) {
    return null;
  }
  return {
    dice: view.dice,
    sheet,
    entries: possibleEntries(sheet, view.dice, view.rules),
    mayRoll: view.rolls < ROLLS_PER_TURN,
  };
}

/** Häufigste Augenzahl; bei Gleichstand die höhere. */
export function mostFrequentFace(dice: Dice): number {
  const counts = faceCounts(dice);
  return counts.reduce((best, count, i) => (count >= (counts[best - 1] ?? 0) ? i + 1 : best), 1);
}

/** Der Eintrag mit dem höchsten Wert; bei Gleichstand der erste im Block. */
export function bestEntry(entries: readonly Entry[], value: (entry: Entry) => number): Entry {
  const [first, ...rest] = entries;
  if (first === undefined) {
    throw new Error('Kein freies Feld');
  }
  return rest.reduce((best, entry) => (value(entry) > value(best) ? entry : best), first);
}
