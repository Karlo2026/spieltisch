import { FACES, type RuleOptions } from '@kniffel/engine';
import { FIRST_ROLL, PLUS, ROLL_COUNT, SET_COUNT, SMALLER } from './multisets.ts';
import { FIELD_COUNT, stateIndex, UPPER_COUNT } from './states.ts';

// Lokale Kopien der Importe: Vitest macht aus jedem Zugriff auf einen Import einen Getter-Aufruf,
// was die inneren Schleifen mehr als zehnmal langsamer macht.
const plus = PLUS;
const smallerSets = SMALLER;
const FIRST = FIRST_ROLL;
const ROLLS = ROLL_COUNT;
const SETS_TOTAL = SET_COUNT;
const FIELDS = FIELD_COUNT;
const UPPERS = UPPER_COUNT;
const indexOfState = stateIndex;
const DIE_FACES = FACES;

/** Erwartete Restpunkte ab einem Zustand. */
export type ValueOf = (index: number) => number;

/** Wert eines Eintrags: Punkte jetzt (samt Bonus) plus alles, was danach noch kommt. */
export function entryValue(
  mask: number,
  upper: number,
  field: number,
  points: number,
  valueOf: ValueOf,
  rules: RuleOptions,
): number {
  const cap = rules.upperBonusThreshold;
  let nextUpper = upper;
  let gain = points;
  if (field < UPPERS) {
    nextUpper = Math.min(cap, upper + points);
    if (upper < cap && nextUpper >= cap) gain += rules.upperBonus;
  }
  return gain + valueOf(indexOfState(mask | (1 << field), nextUpper, rules));
}

/** Erwartungswert jeder Haltemenge, wenn die übrigen Würfel neu fallen. */
function expectations(rollValues: Float64Array, out: Float64Array): void {
  out.set(rollValues, FIRST);
  // Rückwärts: Jede Menge ist der Mittelwert über den nächsten hinzukommenden Würfel.
  for (let id = FIRST - 1; id >= 0; id--) {
    let sum = 0;
    for (let face = 0; face < DIE_FACES; face++) sum += out[plus[id * DIE_FACES + face] ?? 0] ?? 0;
    out[id] = sum / DIE_FACES;
  }
}

/** Je Wurf der beste Erwartungswert über alle Haltemöglichkeiten. */
function bestKeeps(keeps: Float64Array, work: Float64Array, out: Float64Array): void {
  work.set(keeps);
  for (let id = 1; id < SETS_TOTAL; id++) {
    let best = work[id] ?? 0;
    for (const smaller of smallerSets[id] ?? []) best = Math.max(best, work[smaller] ?? 0);
    work[id] = best;
  }
  out.set(work.subarray(FIRST));
}

/** Alle Zwischenwerte eines Zugs für einen Zustand; die Puffer werden wiederverwendet. */
export function createTurnSolver(points: Uint8Array, rules: RuleOptions) {
  /** Nach dem dritten Wurf: bester Eintrag je Wurf. */
  const final = new Float64Array(ROLLS);
  const second = new Float64Array(ROLLS);
  const first = new Float64Array(ROLLS);
  /** Haltewerte vor dem dritten und vor dem zweiten Wurf. */
  const beforeThird = new Float64Array(SETS_TOTAL);
  const beforeSecond = new Float64Array(SETS_TOTAL);
  const opening = new Float64Array(SETS_TOTAL);
  const work = new Float64Array(SETS_TOTAL);

  return {
    beforeSecond,
    beforeThird,
    /** Rechnet den Zug durch und liefert den Erwartungswert vor dem ersten Wurf. */
    solve(mask: number, upper: number, valueOf: ValueOf): number {
      final.fill(-Infinity);
      for (let field = 0; field < FIELDS; field++) {
        if (mask & (1 << field)) continue;
        for (let roll = 0; roll < ROLLS; roll++) {
          const p = points[roll * FIELDS + field] ?? 0;
          const value = entryValue(mask, upper, field, p, valueOf, rules);
          if (value > (final[roll] ?? 0)) final[roll] = value;
        }
      }
      expectations(final, beforeThird);
      bestKeeps(beforeThird, work, second);
      expectations(second, beforeSecond);
      bestKeeps(beforeSecond, work, first);
      expectations(first, opening);
      return opening[0] ?? 0;
    },
  };
}
