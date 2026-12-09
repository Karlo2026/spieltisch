import { playMatch, type BotSeat, type Entrant, type GameModule, type Standing } from './game.ts';
import { placementPointsByPlace } from './placement.ts';
import type { Rng } from './rng.ts';

/**
 * Ein winziges Spiel nur für Tests: Reihum nimmt man 1 oder 2 Steine vom Haufen; wer den letzten
 * nimmt, verliert. Zufall gibt es nur beim Anfang (Haufengröße) und bei der Sicht des Bots nicht.
 */
export interface TestState {
  readonly playerCount: number;
  readonly pile: number;
  readonly turn: number;
  readonly taken: readonly number[];
  readonly loser: number | null;
}
export type TestAction = { readonly type: 'take'; readonly n: 1 | 2 };
export type TestEvent = { readonly type: 'took'; readonly player: number; readonly n: number };
export interface TestProfile {
  readonly id: string;
  /** Wie oft der Bot zwei Steine nimmt (0 bis 1). */
  readonly greed: number;
}
export interface TestPart {
  games: number;
  pair: number[][];
}

const bot = (greed: number): BotSeat<TestState, TestAction, TestEvent> => ({
  decide(_view, legal, rng) {
    const [one, two] = legal;
    return two !== undefined && rng.next() < greed ? two : (one as TestAction);
  },
});

export const testGame: GameModule<
  TestState,
  TestAction,
  TestEvent,
  TestState,
  Standing,
  TestProfile,
  TestPart,
  null,
  { readonly games: number; readonly ids: readonly string[] }
> = {
  id: 'testspiel',
  name: 'Testspiel',
  minPlayers: 2,
  maxPlayers: 4,
  builtinIds: ['gierig'],
  chooseFirst: (playerCount, rng) => rng.nextInt(playerCount),
  start: ({ playerCount, first }, rng) => ({
    playerCount,
    pile: 10 + rng.nextInt(10),
    turn: first,
    taken: new Array<number>(playerCount).fill(0),
    loser: null,
  }),
  legalActions: (state) =>
    state.pile >= 2
      ? [
          { type: 'take', n: 1 },
          { type: 'take', n: 2 },
        ]
      : [{ type: 'take', n: 1 }],
  apply(state, action) {
    const pile = state.pile - action.n;
    const taken = state.taken.map((n, i) => (i === state.turn ? n + action.n : n));
    return {
      state: {
        ...state,
        pile,
        taken,
        turn: (state.turn + 1) % state.playerCount,
        loser: pile === 0 ? state.turn : null,
      },
      events: [{ type: 'took', player: state.turn, n: action.n }],
    };
  },
  viewOf: (state) => state,
  current: (state) => state.turn,
  isOver: (state) => state.loser !== null,
  score(state: TestState, rng: Rng): Standing {
    const others = state.taken.map((_, i) => i).filter((i) => i !== state.loser);
    const shuffled = others.sort(() => rng.next() - 0.5);
    const ranking = [...shuffled, state.loser ?? 0];
    const places = ranking.map(() => 0);
    ranking.forEach((player, place) => {
      places[player] = place + 1;
    });
    const points = placementPointsByPlace(state.playerCount);
    return {
      ranking,
      places,
      placementPoints: places.map((place) => points[place - 1] ?? 0),
    };
  },
  parseAction(data) {
    const raw = data as { type?: unknown; n?: unknown } | null;
    return raw?.type === 'take' && (raw.n === 1 || raw.n === 2) ? { type: 'take', n: raw.n } : null;
  },
  parseProfile(data) {
    const raw = data as { id?: unknown; greed?: unknown } | null;
    return typeof raw?.id === 'string' && typeof raw.greed === 'number'
      ? { id: raw.id, greed: raw.greed }
      : null;
  },
  botSeat: (entrant: Entrant<TestProfile>) => bot(entrant.profile?.greed ?? 1),
  sim: {
    empty: (n) => ({
      games: 0,
      pair: Array.from({ length: n }, () => new Array<number>(n).fill(0)),
    }),
    merge(into, from) {
      into.games += from.games;
      from.pair.forEach((row, a) => {
        row.forEach((value, b) => {
          const target = into.pair[a];
          if (target !== undefined) target[b] = (target[b] ?? 0) + value;
        });
      });
      return into;
    },
    pairWins: (part) => part.pair,
    summary: (part, ids) => ({ games: part.games, ids }),
    prepare(entrants) {
      return (part, seats, first, rng) => {
        const bots = seats.map((entrant) => {
          const found = entrants[entrant];
          if (found === undefined) throw new Error('Unbekannter Teilnehmer');
          return bot(found.profile?.greed ?? 1);
        });
        const start = testGame.start({ playerCount: seats.length, first }, rng);
        const score = testGame.score(playMatch(testGame, start, bots, rng), rng);
        part.games++;
        seats.forEach((a, i) => {
          seats.forEach((b, j) => {
            const row = part.pair[a];
            if (row === undefined || a === b) return;
            const own = score.places[i] ?? 0;
            const other = score.places[j] ?? 0;
            row[b] = (row[b] ?? 0) + (own < other ? 1 : own === other ? 0.5 : 0);
          });
        });
      };
    },
  },
};
