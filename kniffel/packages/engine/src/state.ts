import type { Dice } from './dice.ts';
import type { RuleOptions } from './rules.ts';
import type { Sheet } from './sheet.ts';

export type PlayerId = number;

export type Phase = { readonly kind: 'turn' } | { readonly kind: 'gameOver' };

/** Der ganze Spielstand. Bei Kniffel ist nichts verdeckt, jeder darf alles sehen. */
export interface GameState {
  readonly rules: RuleOptions;
  readonly playerCount: number;
  readonly starter: PlayerId;
  readonly current: PlayerId;
  /** Letzter Wurf; `null` vor dem ersten Wurf eines Zugs. */
  readonly dice: Dice | null;
  /** Würfe, die im laufenden Zug schon gemacht sind (0 bis 3). */
  readonly rolls: number;
  readonly sheets: readonly Sheet[];
  readonly phase: Phase;
}

export function nextPlayer(player: PlayerId, playerCount: number): PlayerId {
  return (player + 1) % playerCount;
}
