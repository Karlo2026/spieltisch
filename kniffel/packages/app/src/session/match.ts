import type { BotProfile } from '@kniffel/bots';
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
  type Rng,
  type Scoreboard,
} from '@kniffel/engine';

/** Der Mensch sitzt immer auf Platz 0, die Bots folgen im Uhrzeigersinn. */
export const HUMAN = 0;
export const MAX_BOTS = 5;
const BOT_NAMES = ['Karl', 'Greta', 'Otto', 'Ilse', 'Bruno'];

/** Eine laufende Sitzung samt aktueller Partie. Reine Daten, damit sie gespeichert werden kann. */
export interface Match {
  readonly level: string;
  readonly profile: BotProfile;
  readonly names: readonly string[];
  readonly board: Scoreboard;
  readonly state: GameState;
  /** Punktzuwachs des Menschen je Runde der laufenden Partie. */
  readonly myRounds: readonly number[];
  /** Wertung, sobald die Partie vorbei ist. */
  readonly result: GameScore | null;
}

export function createMatch(level: string, profile: BotProfile, bots: number, rng: Rng): Match {
  const names = ['Du', ...BOT_NAMES.slice(0, bots)];
  const board = newScoreboard(names.length, rng);
  const state = startGame({ playerCount: names.length, starter: board.starter }, rng);
  return { level, profile, names, board, state, myRounds: [], result: null };
}

export function nextGame(match: Match, rng: Rng): Match {
  const state = startGame({ playerCount: match.names.length, starter: match.board.starter }, rng);
  return { ...match, state, myRounds: [], result: null };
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
  return usable ? (match as Match) : null;
}
