import {
  applyAction,
  getPlayerView,
  legalActions,
  MAX_PLAYERS,
  MIN_PLAYERS,
  scoreRound,
  startRound,
  type Action,
  type GameEvent,
  type GameState,
  type PlayerView,
  type RoundScore,
} from '@blanko/engine';
import {
  chooseFirst,
  pairwiseWins,
  playMatch,
  type BotSeat,
  type Rng,
  type Entrant,
  type GameModule,
  type SimKit,
  type Standing,
} from '@spieltisch/core';
import { freshMemory, recall, updateMemory, type Memory } from './memory.ts';
import { parseAction } from './parse-action.ts';
import { parseProfile, seatFromProfile, type BotProfile } from './profile.ts';
import { randomBot } from './random-bot.ts';
import type { Seat } from './runner.ts';
import { summarize, type RoundRecord, type Summary } from './sim-summary.ts';
import { ValidationError } from '@spieltisch/core';

/** Schutz vor Profilen, die nie klopfen; echte Runden dauern im Mittel 20 bis 40 Züge. */
const TURN_LIMIT = 1000;

export const RANDOM_ENTRANT_ID = 'zufall';

export type BlankoScore = RoundScore & Standing;

/** Ein Platz mit Gedächtnis: Der Bot sieht nur, was er sich gemerkt hat. */
export function botSeatOf(seat: Seat): BotSeat<PlayerView, Action, GameEvent> {
  let memory: Memory = freshMemory;
  return {
    perceive: (view) => recall(view, memory),
    decide: (view, legal, rng) => seat.bot.chooseAction(view, legal, rng),
    // Gedächtnisse ohne Vergessen ändern sich nie und werden übersprungen.
    ...(seat.forgetRate === 0
      ? {}
      : {
          observe: (events: readonly GameEvent[], view: () => PlayerView, rng: Rng) => {
            memory = updateMemory(memory, events, view(), seat.forgetRate, rng);
          },
        }),
  };
}

const seatOf = (entrant: Entrant<BotProfile>): Seat =>
  entrant.profile === null ? { bot: randomBot, forgetRate: 0 } : seatFromProfile(entrant.profile);

const scored = (state: GameState, rng: Rng): BlankoScore => {
  const score = scoreRound(state, rng);
  const places = score.ranking.map(() => 0);
  score.ranking.forEach((player, place) => {
    places[player] = place + 1;
  });
  return { ...score, places };
};

type Part = RoundRecord[];

const sim: SimKit<BotProfile, Part, null, { readonly summary: Summary }> = {
  empty: () => [],
  merge(into, from) {
    for (const record of from) into.push(record);
    return into;
  },
  pairWins: (part, entrantCount) =>
    pairwiseWins(
      part.map((record) => record.ranking.map((seat) => record.seats[seat] ?? -1)),
      entrantCount,
    ),
  summary: (part, ids) => ({ summary: summarize(part, ids) }),
  prepare(entrants) {
    const seatsByEntrant = entrants.map(seatOf);
    return (part, seats, first, rng) => {
      const players = seats.map((entrant) => {
        const seat = seatsByEntrant[entrant];
        if (seat === undefined) throw new Error(`Unbekannter Teilnehmer ${String(entrant)}`);
        return botSeatOf(seat);
      });
      const start = startRound({ playerCount: seats.length, dealer: first }, rng);
      const final = playMatch(blankoGame, start, players, rng);
      const score = scoreRound(final, rng);
      part.push({
        seats,
        placementPoints: score.placementPoints,
        handPoints: score.handPoints,
        ranking: score.ranking,
        knocker: final.knocker,
        turns: final.turnCount,
        aborted: final.phase.kind !== 'roundOver',
      });
    };
  },
};

export const blankoGame: GameModule<
  GameState,
  Action,
  GameEvent,
  PlayerView,
  BlankoScore,
  BotProfile,
  Part,
  null,
  { readonly summary: Summary }
> = {
  id: 'blanko',
  name: 'Blanko',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  builtinIds: [RANDOM_ENTRANT_ID],
  chooseFirst,
  start: ({ playerCount, first }, rng) => startRound({ playerCount, dealer: first }, rng),
  legalActions,
  apply: applyAction,
  viewOf: getPlayerView,
  current: (state) => state.current,
  isOver: (state) => state.phase.kind === 'roundOver',
  stalled: (state) => state.turnCount >= TURN_LIMIT,
  score: scored,
  parseAction(data) {
    try {
      return parseAction(data);
    } catch (error) {
      if (error instanceof ValidationError) return null;
      throw error;
    }
  },
  parseProfile(data) {
    try {
      return parseProfile(data);
    } catch (error) {
      if (error instanceof ValidationError) return null;
      throw error;
    }
  },
  botSeat(entrant, _resources, options) {
    const seat = seatOf(entrant);
    return botSeatOf(options?.attentive === true ? { ...seat, forgetRate: 0 } : seat);
  },
  sim,
};
