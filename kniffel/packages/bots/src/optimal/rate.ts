import {
  CATEGORIES,
  ROLLS_PER_TURN,
  type Action,
  type Dice,
  type GameState,
  type Held,
} from '@kniffel/engine';
import { FIRST_ROLL, SETS, setId, SMALLER } from './multisets.ts';
import { FIELD_COUNT, pointsTable, stateOf } from './states.ts';
import { tableValue, type ValueTable } from './table.ts';
import { createTurnSolver, entryValue } from './turn-values.ts';

/** Eine mögliche Entscheidung mit der erwarteten Restpunktzahl. */
export interface Rated {
  readonly action: Action;
  readonly value: number;
}

/** Alle echten Teilmengen eines Wurfs. */
function keepsOf(id: number): readonly number[] {
  const found = new Set<number>();
  const visit = (set: number): void => {
    for (const smaller of SMALLER[set] ?? []) {
      if (!found.has(smaller)) {
        found.add(smaller);
        visit(smaller);
      }
    }
  };
  visit(id);
  return [...found];
}

/** Welche Würfel liegen bleiben, um genau diese Menge zu halten. */
function heldFor(dice: Dice, keep: Dice): Held {
  const wanted = [...keep];
  return dice.map((die) => {
    const i = wanted.indexOf(die);
    if (i < 0) return false;
    wanted.splice(i, 1);
    return true;
  });
}

/**
 * Bewertet nach einem Wurf jede Entscheidung auf derselben Skala: Eintragen und Weiterwürfeln.
 * Der zuletzt gerechnete Zug bleibt gespeichert, weil jeder Zug bis zu dreimal gefragt wird.
 */
export function createRater(table: ValueTable, rules: GameState['rules']) {
  const points = pointsTable(rules);
  const solver = createTurnSolver(points, rules);
  const valueOf = (index: number): number => tableValue(table, index);
  let solved = '';

  return (view: GameState): readonly Rated[] => {
    const sheet = view.sheets[view.current];
    if (view.dice === null || sheet === undefined) {
      throw new Error('Bewertet wird erst nach dem Wurf');
    }
    const { dice } = view;
    const { mask, upper } = stateOf(sheet, view.rules);
    const id = setId(dice);
    const roll = id - FIRST_ROLL;
    const rated: Rated[] = [];

    for (let field = 0; field < FIELD_COUNT; field++) {
      const category = CATEGORIES[field];
      if (mask & (1 << field) || category === undefined) continue;
      const p = points[roll * FIELD_COUNT + field] ?? 0;
      rated.push({
        action: { type: 'score', category },
        value: entryValue(mask, upper, field, p, valueOf, view.rules),
      });
    }
    if (view.rolls < ROLLS_PER_TURN) {
      const key = `${String(mask)}:${String(upper)}`;
      if (key !== solved) {
        solver.solve(mask, upper, valueOf);
        solved = key;
      }
      const keeps = view.rolls === 1 ? solver.beforeSecond : solver.beforeThird;
      for (const keep of keepsOf(id)) {
        rated.push({
          action: { type: 'roll', held: heldFor(dice, SETS[keep] ?? []) },
          value: keeps[keep] ?? 0,
        });
      }
    }
    return rated;
  };
}
