import type { Action } from '@blanko/engine';
import { expectInteger, expectKeys, expectRecord, ValidationError } from '@spieltisch/core';

/** Größter sinnvoller Platz- oder Spielerindex; Strafkarten verlängern Hände über 4 Plätze hinaus. */
const MAX_INDEX = 63;

const index = (value: unknown, path: string): number => expectInteger(value, path, 0, MAX_INDEX);

/** Ein Zug, wie ihn die Engine kennt; ob er erlaubt ist, entscheidet erst der Server. */
export function parseAction(value: unknown, path = 'action'): Action {
  const raw = expectRecord(value, path);
  switch (raw.type) {
    case 'draw':
    case 'knock':
    case 'discardDrawn':
      expectKeys(raw, ['type'], path);
      return { type: raw.type };
    case 'matchDiscard':
    case 'keep':
    case 'peekOwn':
      expectKeys(raw, ['type', 'slot'], path);
      return { type: raw.type, slot: index(raw.slot, `${path}.slot`) };
    case 'peekOpponent':
      expectKeys(raw, ['type', 'target', 'targetSlot'], path);
      return {
        type: raw.type,
        target: index(raw.target, `${path}.target`),
        targetSlot: index(raw.targetSlot, `${path}.targetSlot`),
      };
    case 'blindSwap':
      expectKeys(raw, ['type', 'slot', 'target', 'targetSlot'], path);
      return {
        type: raw.type,
        slot: index(raw.slot, `${path}.slot`),
        target: index(raw.target, `${path}.target`),
        targetSlot: index(raw.targetSlot, `${path}.targetSlot`),
      };
    default:
      throw new ValidationError(`${path}.type: unbekannter Zug`);
  }
}
