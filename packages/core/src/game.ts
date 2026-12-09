import type { Rng } from './rng.ts';

/** Ergebnis einer Runde oder Partie, so weit es für alle Spiele gleich ist. */
export interface Standing {
  /** Plätze von vorn nach hinten. */
  readonly ranking: readonly number[];
  /** Platzzahl je Platz (1 = Sieger); bei geteilten Plätzen gleich. */
  readonly places: readonly number[];
  /** Platzierungspunkte je Platz (siehe `placementPointsByPlace`). */
  readonly placementPoints: readonly number[];
}

export interface StartOptions {
  readonly playerCount: number;
  /** Wer anfängt (Blanko: Geber, Kniffel: Starter); wechselt von Partie zu Partie. */
  readonly first: number;
}

/**
 * Ein Bot auf einem Platz, für eine Partie. Er hält sein eigenes Gedächtnis; neue Partie, neuer
 * `BotSeat`.
 */
export interface BotSeat<View, Action, Event> {
  /** Sieht, was nach einem Zug passiert ist; `view` liefert die Sicht dieses Platzes danach. */
  observe?(events: readonly Event[], view: () => View, rng: Rng): void;
  /** Was der Bot von seiner Sicht behält (Gedächtnis); ohne Angabe die Sicht selbst. */
  perceive?(view: View): View;
  /**
   * Die Wahl auf einer schon gefilterten Sicht, ohne eigenen Zustand. Der Server gibt dafür nur die
   * gefilterte Sicht an einen Worker weiter; `observe` und `perceive` bleiben beim Raum.
   */
  decide(view: View, legal: readonly Action[], rng: Rng): Action;
}

/** Teilnehmer einer Simulation: ein Profil oder (ohne Profil) ein fest eingebauter Bot. */
export interface Entrant<Profile> {
  readonly id: string;
  readonly profile: Profile | null;
}

/**
 * Was die Simulation je Spiel braucht: eine Partie spielen und zählen, Zählungen zusammenführen,
 * auswerten. `Part` sind die Zählungen eines Pakets; `Resources` sind Daten, die ein Bot braucht
 * (Kniffel: die Tabelle des OptimalBot).
 */
export interface SimKit<Profile, Part, Resources, Summary extends object> {
  empty(entrantCount: number): Part;
  /** Addiert `from` auf `into`, immer in Paketreihenfolge. */
  merge(into: Part, from: Part): Part;
  /** Die Zählung, aus der die Elo-Wertung entsteht: wie oft a vor b lag (Gleichstand halb). */
  pairWins(part: Part, entrantCount: number): number[][];
  /** Felder des Ergebnisses nach `command` und `options`; Reihenfolge bestimmt die Ausgabe. */
  summary(part: Part, ids: readonly string[]): Summary;
  /** Bereitet ein Paket vor und liefert die Funktion, die eine Partie spielt und zählt. */
  prepare(
    entrants: readonly Entrant<Profile>[],
    resources: Resources,
  ): (part: Part, seats: readonly number[], first: number, rng: Rng) => void;
}

/**
 * Die Schnittstelle, die jedes Spiel einmal erfüllt. App, Labor und Server kennen die Spiele
 * nur darüber.
 */
export interface GameModule<
  State,
  Action,
  Event,
  View,
  Score extends Standing,
  Profile,
  Part,
  Res,
  Summary extends object,
> {
  readonly id: string;
  readonly name: string;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  /** Wer in der ersten Partie anfängt. */
  chooseFirst(playerCount: number, rng: Rng): number;
  start(options: StartOptions, rng: Rng): State;
  legalActions(state: State): readonly Action[];
  apply(
    state: State,
    action: Action,
    rng: Rng,
  ): { readonly state: State; readonly events: readonly Event[] };
  viewOf(state: State, seat: number): View;
  current(state: State): number;
  /** Ende der Partie. `stalled` bricht Simulationen ab, die nie enden (nur Blanko). */
  isOver(state: State): boolean;
  stalled?(state: State): boolean;
  score(state: State, rng: Rng): Score;
  /** Prüft unbekannte Daten (aus dem Netz) und liefert eine Aktion oder `null`. */
  parseAction(data: unknown): Action | null;
  /** Prüft ein Profil aus unbekannten Daten. */
  parseProfile(data: unknown): Profile | null;
  /** Bot-Platz für ein Profil; ohne Profil der eingebaute Bot mit dieser Kennung. */
  botSeat(
    entrant: Entrant<Profile>,
    resources: Res,
    /** `attentive`: ein Mensch, für den ein Bot einspringt, vergisst nichts. */
    options?: { readonly attentive?: boolean },
  ): BotSeat<View, Action, Event>;
  /** Kennungen der eingebauten Bots ohne Profil. */
  readonly builtinIds: readonly string[];
  readonly sim: SimKit<Profile, Part, Res, Summary>;
}

/**
 * Spielt eine Partie mit Bots zu Ende. `observe` sieht nach jedem Zug Ereignisse und neuen Stand.
 * Der Zufall wird in genau der Reihenfolge verbraucht, in der die Spiele ihn bisher verbraucht
 * haben: Zug, danach die Beobachtungen der Plätze von 0 an, dann der nächste Zug.
 */
export function playMatch<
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
  game: GameModule<State, Action, Event, View, Score, Profile, Part, Res, Summary>,
  start: State,
  seats: readonly BotSeat<View, Action, Event>[],
  rng: Rng,
  observe?: (events: readonly Event[], state: State) => void,
): State {
  let state = start;
  while (!game.isOver(state) && game.stalled?.(state) !== true) {
    const player = game.current(state);
    const seat = seats[player];
    if (seat === undefined) throw new Error(`Kein Bot auf Platz ${String(player)}`);
    const view = game.viewOf(state, player);
    const action = seat.decide(seat.perceive?.(view) ?? view, game.legalActions(state), rng);
    const result = game.apply(state, action, rng);
    state = result.state;
    const after = state;
    seats.forEach((other, index) => {
      other.observe?.(result.events, () => game.viewOf(after, index), rng);
    });
    observe?.(result.events, state);
  }
  return state;
}
