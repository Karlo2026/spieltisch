import {
  createRng,
  type BotSeat,
  type Rng,
  type Entrant,
  type GameModule,
  type Standing,
} from '@spieltisch/core';

/** Eine feste Stufe, die ein Raum wählen kann. */
export interface ServerLevel<Profile> {
  readonly id: string;
  readonly label: string;
  readonly profile: Profile;
}

/** Ein Bot-Platz im Raum, ohne Typen des Spiels; Zustand (Gedächtnis) steckt im Objekt. */
export type Mind = BotSeat<unknown, unknown, unknown>;

/** Ein Zug, den ein Bot-Worker rechnen soll. Nur Daten, damit er an den Worker geht. */
export interface BotJob {
  readonly id: number;
  readonly game: string;
  readonly level: string;
  /** Die Sicht nach `perceive`. */
  readonly view: unknown;
  readonly legal: readonly unknown[];
  readonly seed: number;
}

export interface BotAnswer {
  readonly id: number;
  readonly action: unknown;
}

/**
 * Was der Server von einem Spiel braucht, ohne dessen Typen: Raum und Hub arbeiten mit `unknown`
 * und rufen nur diese Funktionen auf. `driverFor` baut sie einmal aus einem `GameModule`.
 */
export interface Driver {
  readonly id: string;
  readonly name: string;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly levels: readonly { readonly level: string; readonly label: string }[];
  readonly defaultLevel: string;
  chooseFirst(playerCount: number, rng: Rng): number;
  start(playerCount: number, first: number, rng: Rng): unknown;
  apply(
    state: unknown,
    action: unknown,
    rng: Rng,
  ): { readonly state: unknown; readonly events: readonly unknown[] };
  /** Prüft Daten aus dem Netz; `null`, wenn es keine Aktion dieses Spiels ist. */
  parseAction(data: unknown): unknown;
  /** Prüft die Vorschau; `undefined`, wenn das Spiel keine kennt. */
  parsePreview(data: unknown): unknown;
  isLegal(state: unknown, action: unknown): boolean;
  legal(state: unknown): readonly unknown[];
  current(state: unknown): number;
  isOver(state: unknown): boolean;
  viewOf(state: unknown, seat: number): unknown;
  score(state: unknown, rng: Rng): Standing;
  /** Neuer Bot-Platz; `attentive`: ein Mensch, für den ein Bot einspringt, vergisst nichts. */
  mind(level: string, attentive: boolean): Mind;
  /** Rechnet einen Zug auf einer schon gefilterten Sicht; läuft im Worker. */
  decide(job: BotJob): unknown;
}

/** Sortiert Schlüssel, damit gleiche Daten gleich aussehen, egal wie das Objekt gebaut wurde. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Baut den Treiber eines Spiels. Die Typumwandlungen von `unknown` zurück sind sicher, weil Zustände
 * und Aktionen nur von diesem Modul erzeugt oder von `parseAction` geprüft werden.
 */
export function driverFor<
  State,
  Action,
  Event,
  View,
  Score extends Standing,
  Profile,
  Part,
  Res,
  Summary extends object,
>(
  module: GameModule<State, Action, Event, View, Score, Profile, Part, Res, Summary>,
  config: {
    readonly levels: readonly ServerLevel<Profile>[];
    readonly defaultLevel: string;
    /** Daten, die Bots brauchen; wird erst im Worker aufgerufen und einmal gehalten. */
    readonly resources: () => Res;
    readonly parsePreview?: (data: unknown) => unknown;
  },
): Driver {
  const entrant = (level: string): Entrant<Profile> => {
    const found = config.levels.find((l) => l.id === level) ?? config.levels[0];
    if (found === undefined) throw new Error(`${module.id}: keine Stufen`);
    return { id: found.id, profile: found.profile };
  };
  let loaded: { readonly value: Res } | null = null;
  const resources = (): Res => {
    loaded ??= { value: config.resources() };
    return loaded.value;
  };
  const seats = new Map<string, BotSeat<View, Action, Event>>();
  return {
    id: module.id,
    name: module.name,
    minPlayers: Math.max(2, module.minPlayers),
    maxPlayers: module.maxPlayers,
    levels: config.levels.map(({ id, label }) => ({ level: id, label })),
    defaultLevel: config.defaultLevel,
    chooseFirst: (playerCount, rng) => module.chooseFirst(playerCount, rng),
    start: (playerCount, first, rng) => module.start({ playerCount, first }, rng),
    apply(state, action, rng) {
      return module.apply(state as State, action as Action, rng);
    },
    parseAction: (data) => module.parseAction(data),
    parsePreview: (data) =>
      config.parsePreview === undefined ? undefined : config.parsePreview(data),
    isLegal(state, action) {
      const key = canonical(action);
      return module.legalActions(state as State).some((legal) => canonical(legal) === key);
    },
    legal: (state) => module.legalActions(state as State),
    current: (state) => module.current(state as State),
    isOver: (state) => module.isOver(state as State),
    viewOf: (state, seat) => module.viewOf(state as State, seat),
    score: (state, rng) => module.score(state as State, rng),
    mind: (level, attentive) => module.botSeat(entrant(level), undefined as Res, { attentive }),
    decide(job) {
      // Zustandslos: Gedächtnis und Filter liegen beim Raum, hier zählt nur die Wahl.
      let seat = seats.get(job.level);
      if (seat === undefined) {
        seat = module.botSeat(entrant(job.level), resources());
        seats.set(job.level, seat);
      }
      return seat.decide(job.view as View, job.legal as readonly Action[], createRng(job.seed));
    },
  };
}
