import {
  applyAction,
  legalActions,
  MAX_PLAYERS,
  MIN_PLAYERS,
  scoreGame,
  startGame,
  type Action,
  type GameEvent,
  type GameScore,
  type GameState,
} from '@kniffel/engine';
import {
  chooseFirst,
  playMatch,
  type BotSeat,
  type Entrant,
  type GameModule,
  type SimKit,
  type Standing,
} from '@spieltisch/core';
import type { Bot } from './bot.ts';
import { greedyBot } from './greedy-bot.ts';
import type { ValueTable } from './optimal/table.ts';
import { parseAction } from './parse-action.ts';
import { botFromProfile, parseProfile, type BotProfile } from './profile.ts';
import { randomBot } from './random-bot.ts';
import { playAndCount } from './sim-play.ts';
import { summarize, type EntrantSummary } from './sim-summary.ts';
import { emptyTally, mergeInto, type Tally } from './sim-tally.ts';
import { ValidationError } from '@spieltisch/core';

const BUILTIN = { zufall: randomBot, gierig: greedyBot } as const;
type BuiltinId = keyof typeof BUILTIN;

export const BUILTIN_IDS = Object.keys(BUILTIN) as readonly BuiltinId[];

/** Bei Kniffel ist nichts verdeckt; die Sicht ist der ganze Spielstand. */
export type KniffelScore = GameScore & Standing;

/** Der Bot eines Teilnehmers; `table` braucht nur ein OptimalBot-Profil. */
export function botFor(entrant: Entrant<BotProfile>, table: ValueTable | null): Bot {
  if (entrant.profile !== null) return botFromProfile(entrant.profile, table);
  const builtin = BUILTIN_IDS.find((id) => id === entrant.id);
  if (builtin === undefined) throw new Error(`Unbekannter eingebauter Bot: ${entrant.id}`);
  return BUILTIN[builtin];
}

export const botSeatOf = (bot: Bot): BotSeat<GameState, Action, GameEvent> => ({
  decide: (view, legal, rng) => bot.chooseAction(view, legal, rng),
});

export type KniffelSummary = {
  readonly games: number;
  readonly entrants: readonly EntrantSummary[];
};

const sim: SimKit<BotProfile, Tally, ValueTable | null, KniffelSummary> = {
  empty: emptyTally,
  merge: mergeInto,
  pairWins: (tally) => tally.pairWins,
  summary: (tally, ids) => ({
    games: tally.games,
    entrants: tally.entrants.map((t, i) => summarize(ids[i] ?? '', t)),
  }),
  prepare(entrants, table) {
    // Bots sind zustandslos und werden je Paket einmal gebaut.
    const bots = entrants.map((entrant) => botFor(entrant, table));
    return (tally, seats, first, rng) => {
      const seated = seats.map((entrant) => {
        const bot = bots[entrant];
        if (bot === undefined) throw new Error(`Unbekannter Teilnehmer ${String(entrant)}`);
        return botSeatOf(bot);
      });
      playAndCount(
        tally,
        seats,
        (start, observe) => playMatch(kniffelGame, start, seated, rng, observe),
        first,
        rng,
      );
    };
  },
};

const orNull = <T>(parse: () => T): T | null => {
  try {
    return parse();
  } catch (error) {
    if (error instanceof ValidationError) return null;
    throw error;
  }
};

export const kniffelGame: GameModule<
  GameState,
  Action,
  GameEvent,
  GameState,
  KniffelScore,
  BotProfile,
  Tally,
  ValueTable | null,
  KniffelSummary
> = {
  id: 'kniffel',
  name: 'Kniffel',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  builtinIds: BUILTIN_IDS,
  chooseFirst,
  start: ({ playerCount, first }, rng) => startGame({ playerCount, starter: first }, rng),
  legalActions,
  apply: applyAction,
  viewOf: (state) => state,
  current: (state) => state.current,
  isOver: (state) => state.phase.kind === 'gameOver',
  score: scoreGame,
  parseAction: (data) => orNull(() => parseAction(data)),
  parseProfile: (data) => orNull(() => parseProfile(data)),
  botSeat(entrant, table) {
    // Der Bot entsteht erst beim ersten Zug: Der Server hält Plätze, ohne die Tabelle zu laden.
    let bot: Bot | null = null;
    return {
      decide(view, legal, rng) {
        bot ??= botFor(entrant, table);
        return bot.chooseAction(view, legal, rng);
      },
    };
  },
  sim,
};
