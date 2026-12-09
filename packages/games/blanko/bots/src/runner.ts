import type { GameState } from '@blanko/engine';
import { playMatch, type Rng } from '@spieltisch/core';
import type { Bot } from './bot.ts';
import { blankoGame, botSeatOf } from './game.ts';

/** Ein Platz am Tisch: welcher Bot spielt und wie vergesslich er ist. */
export interface Seat {
  readonly bot: Bot;
  readonly forgetRate: number;
}

/**
 * Spielt eine Runde bis zum Ende oder bis `turnLimit` weitere Züge gespielt sind. Das Limit
 * schützt vor Runden, in denen kein Bot je klopft; abgebrochene Runden erkennt der Aufrufer an
 * `phase.kind !== 'roundOver'`. Jeder Bot bekommt nur seine Sicht, gefiltert durch sein
 * Gedächtnis (siehe `botSeatOf`).
 */
export function playRound(
  start: GameState,
  seats: readonly Seat[],
  rng: Rng,
  turnLimit = Infinity,
): GameState {
  const lastTurn = start.turnCount + turnLimit;
  const game = { ...blankoGame, stalled: (state: GameState) => state.turnCount >= lastTurn };
  return playMatch(game, start, seats.map(botSeatOf), rng);
}
