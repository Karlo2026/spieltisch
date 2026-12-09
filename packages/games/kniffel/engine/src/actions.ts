import type { Category } from './categories.ts';
import type { Dice, Held } from './dice.ts';
import type { PlayerId } from './state.ts';

export type Action =
  | { readonly type: 'roll'; readonly held: Held }
  | { readonly type: 'score'; readonly category: Category };

/** Was passiert ist; die App leitet daraus die Animationen ab. */
export type GameEvent =
  | { readonly type: 'held'; readonly player: PlayerId; readonly held: Held }
  | {
      readonly type: 'rolled';
      readonly player: PlayerId;
      readonly dice: Dice;
      /** 1, 2 oder 3. */
      readonly roll: number;
    }
  | {
      readonly type: 'scored';
      readonly player: PlayerId;
      readonly category: Category;
      readonly points: number;
      readonly extraBonus: number;
    }
  | {
      readonly type: 'struck';
      readonly player: PlayerId;
      readonly category: Category;
      readonly extraBonus: number;
    }
  | { readonly type: 'gameOver' };

/** Eindeutiger Schlüssel, um Aktionen zu vergleichen. */
export function actionKey(action: Action): string {
  return action.type === 'roll'
    ? `roll:${action.held.map((h) => (h ? '1' : '0')).join('')}`
    : `score:${action.category}`;
}
