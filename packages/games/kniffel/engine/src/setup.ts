import type { Rng } from '@spieltisch/core';
import { RULES, type RuleOptions } from './rules.ts';
import { chooseFirstStarter } from './session.ts';
import { EMPTY_SHEET } from './sheet.ts';
import type { GameState, PlayerId } from './state.ts';

export const MIN_PLAYERS = 1;
export const MAX_PLAYERS = 6;

export interface GameConfig {
  readonly playerCount: number;
  /** Wer anfängt; ohne Angabe wird gelost. */
  readonly starter?: PlayerId;
  readonly rules?: RuleOptions;
}

export function startGame(config: GameConfig, rng: Rng): GameState {
  const { playerCount, rules = RULES } = config;
  if (!Number.isInteger(playerCount) || playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    throw new RangeError(`Spielerzahl muss 1 bis 6 sein: ${String(playerCount)}`);
  }
  const starter = config.starter ?? chooseFirstStarter(playerCount, rng);
  if (!Number.isInteger(starter) || starter < 0 || starter >= playerCount) {
    throw new RangeError(`Kein Spieler am Tisch: ${String(starter)}`);
  }
  return {
    rules,
    playerCount,
    starter,
    current: starter,
    dice: null,
    rolls: 0,
    sheets: Array.from({ length: playerCount }, () => EMPTY_SHEET),
    phase: { kind: 'turn' },
  };
}
