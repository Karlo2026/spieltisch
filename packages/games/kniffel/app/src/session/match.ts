import type { BotProfile } from '@kniffel/bots';
import type { Rng } from '@spieltisch/core';
import {
  applyAction,
  newScoreboard,
  recordGame,
  scoreGame,
  sheetTotals,
  startGame,
  type Action,
  type GameEvent,
  type GameScore,
  type GameState,
  type Scoreboard,
} from '@kniffel/engine';

/** Statt einer festen Stufe wählt jede Partie die passende Sprosse der Leiter. */
export const DYNAMIC = 'dynamisch';

/** Der Mensch sitzt immer auf Platz 0, die Bots folgen im Uhrzeigersinn. */
export const HUMAN = 0;
export const MAX_BOTS = 5;
const BOT_NAMES = ['Karl', 'Greta', 'Otto', 'Ilse', 'Bruno'];

/** Eine laufende Sitzung samt aktueller Partie. Reine Daten, damit sie gespeichert werden kann. */
export interface Match {
  /** Schlüssel der festen Stufe oder `DYNAMIC`. */
  readonly level: string;
  /** Die Gegner der laufenden bzw. nächsten Partie; im dynamischen Modus wechseln sie. */
  readonly profile: BotProfile;
  readonly names: readonly string[];
  readonly board: Scoreboard;
  readonly state: GameState;
  /** Punktzuwachs des Menschen je Runde der laufenden Partie. */
  readonly myRounds: readonly number[];
  /** Wertung, sobald die Partie vorbei ist. */
  readonly result: GameScore | null;
  /** Änderung der Spielerstärke durch die beendete Partie. */
  readonly ratingChange: number | null;
}

export function createMatch(level: string, profile: BotProfile, bots: number, rng: Rng): Match {
  const names = ['Du', ...BOT_NAMES.slice(0, bots)];
  const board = newScoreboard(names.length, rng);
  const state = startGame({ playerCount: names.length, starter: board.starter }, rng);
  return { level, profile, names, board, state, myRounds: [], result: null, ratingChange: null };
}

/** Die nächste Partie; `profile` sind die Gegner, im dynamischen Modus neu gewählt. */
export function nextGame(match: Match, profile: BotProfile, rng: Rng): Match {
  const state = startGame({ playerCount: match.names.length, starter: match.board.starter }, rng);
  return { ...match, profile, state, myRounds: [], result: null, ratingChange: null };
}

const myTotal = (state: GameState): number => {
  const sheet = state.sheets[HUMAN];
  return sheet === undefined ? 0 : sheetTotals(sheet, state.rules).total;
};

export function advance(
  match: Match,
  action: Action,
  rng: Rng,
): { match: Match; events: readonly GameEvent[] } {
  const mine = match.state.current === HUMAN && action.type === 'score';
  const { state, events } = applyAction(match.state, action, rng);
  const myRounds = mine
    ? [...match.myRounds, myTotal(state) - myTotal(match.state)]
    : match.myRounds;
  if (state.phase.kind !== 'gameOver') {
    return { match: { ...match, state, myRounds }, events };
  }
  const result = scoreGame(state);
  const board = recordGame(match.board, result.placementPoints);
  return { match: { ...match, state, myRounds, result, board }, events };
}

/** Prüft einen gespeicherten Stand grob; Unbrauchbares wird verworfen. */
export function parseMatch(data: unknown): Match | null {
  const match = data as Partial<Match> | null;
  const players = match?.names?.length;
  const usable =
    players !== undefined &&
    match?.profile !== undefined &&
    Array.isArray(match.myRounds) &&
    match.board?.totals.length === players &&
    match.state?.sheets.length === players &&
    match.result !== undefined;
  return usable ? ({ ratingChange: null, ...match } as Match) : null;
}
