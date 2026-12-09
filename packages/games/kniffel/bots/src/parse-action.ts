import { CATEGORIES, DICE_COUNT, type Action } from '@kniffel/engine';
import { expectKeys, expectRecord, ValidationError } from '@spieltisch/core';

/** Ein Zug, wie ihn die Engine kennt; ob er erlaubt ist, entscheidet erst der Server. */
export function parseAction(value: unknown, path = 'action'): Action {
  const raw = expectRecord(value, path);
  switch (raw.type) {
    case 'roll': {
      expectKeys(raw, ['type', 'held'], path);
      const { held } = raw;
      if (
        !Array.isArray(held) ||
        held.length !== DICE_COUNT ||
        !held.every((h) => typeof h === 'boolean')
      ) {
        throw new ValidationError(`${path}.held: ${String(DICE_COUNT)} Wahrheitswerte erwartet`);
      }
      return { type: 'roll', held: held };
    }
    case 'score': {
      expectKeys(raw, ['type', 'category'], path);
      const category = CATEGORIES.find((c) => c === raw.category);
      if (category === undefined) throw new ValidationError(`${path}.category: unbekanntes Feld`);
      return { type: 'score', category };
    }
    default:
      throw new ValidationError(`${path}.type: unbekannter Zug`);
  }
}
