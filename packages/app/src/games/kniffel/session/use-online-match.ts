import type { GameEvent, GameScore, GameState, Held } from '@kniffel/engine';
import type { ServerMessage } from '@spieltisch/protocol';
import { useEffect, useRef, useState } from 'react';
import type { Connection } from '../../../online/connection.ts';
import { NOTHING, type Selection } from './interaction.ts';
import type { Tempo } from './tempo.ts';
import { entryText, holdText } from './texts.ts';
import type { Fresh } from './use-turns.ts';
import type { Action } from '@kniffel/engine';

/** Ein Stand für diesen Platz, mit den Typen von Kniffel. */
interface KniffelUpdate {
  readonly type: 'update';
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  readonly names: readonly string[];
  readonly totals: readonly number[];
  readonly round: number;
}

type Incoming = KniffelUpdate | { readonly type: 'scored'; readonly score: GameScore };

/**
 * Das Protokoll kennt die Nutzlast nicht; hier wird sie als Kniffel-Stand gelesen. Bei Kniffel ist
 * nichts verdeckt, die Sicht ist der ganze Spielstand. Es wird nur die Form geprüft.
 */
function incoming(message: ServerMessage): Incoming | null {
  if (message.type === 'scored') return { type: 'scored', score: message.score as GameScore };
  if (message.type !== 'update') return null;
  const state = message.view as Partial<GameState>;
  if (!Array.isArray(state.sheets) || typeof state.current !== 'number') return null;
  return {
    type: 'update',
    state: message.view as GameState,
    events: message.events as GameEvent[],
    names: message.names,
    totals: message.totals,
    round: message.round,
  };
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Shown {
  readonly state: GameState;
  readonly names: readonly string[];
  readonly totals: readonly number[];
  readonly round: number;
  readonly result: GameScore | null;
  readonly status: string;
  readonly fresh: Fresh | null;
  /** Würfel, die der Spieler am Zug gehalten hat (aus dem Ereignis `held`). */
  readonly held: Held | null;
}

/** Was der Bildschirm braucht, um online dasselbe Bild zu zeigen wie gegen Bots. */
export interface OnlineMatch {
  readonly state: GameState;
  readonly names: readonly string[];
  readonly totals: readonly number[];
  readonly round: number;
  readonly result: GameScore | null;
  readonly selection: Selection;
  readonly setSelection: (selection: Selection) => void;
  readonly rolling: Held | null;
  /** Gehaltene Würfel des Spielers am Zug, wenn es nicht der eigene ist. */
  readonly othersHeld: readonly boolean[];
  readonly status: string;
  readonly fresh: Fresh | null;
  readonly commit: (action: Action) => void;
}

/** Text und Hervorhebung zu den Ereignissen eines Zugs. */
function describe(
  previous: GameState | null,
  events: readonly GameEvent[],
  names: readonly string[],
  me: number,
): Pick<Shown, 'status' | 'fresh' | 'held'> {
  let status = '';
  let fresh: Fresh | null = null;
  let held: Held | null = null;
  for (const event of events) {
    if (event.type === 'held') {
      held = event.held;
      if (previous?.dice) {
        status = holdText(names[event.player] ?? '', previous.dice, event.held);
      }
    } else if (event.type === 'rolled') {
      if (event.player !== me && status === '') status = `${names[event.player] ?? ''} würfelt.`;
    } else {
      const text = entryText(names, event, me);
      if (text !== null) status = text;
      if ((event.type === 'scored' || event.type === 'struck') && event.player !== me) {
        fresh = { player: event.player, category: event.category };
      }
    }
  }
  return { status, fresh, held };
}

/**
 * Online-Partie: Der Server würfelt und schickt Stand und Ereignisse; sie werden nacheinander
 * abgespielt, damit Würfe und Einträge so zu sehen sind wie gegen Bots. Der Spieler schickt nur
 * Absichten (halten und würfeln, eintragen). Null, solange noch keine Partie läuft.
 */
export function useOnlineMatch(
  connection: Connection,
  tempo: Tempo,
  me: number,
): OnlineMatch | null {
  const [shown, setShown] = useState<Shown | null>(null);
  const shownRef = useRef(shown);
  const queue = useRef<Incoming[]>([]);
  const [selection, setSelection] = useState<Selection>(NOTHING);
  const [rolling, setRolling] = useState<Held | null>(null);
  const rollingRef = useRef(rolling);
  const [preview, setPreview] = useState<readonly boolean[] | null>(null);
  const meRef = useRef(me);
  meRef.current = me;
  const tempoRef = useRef(tempo);
  tempoRef.current = tempo;

  const commitShown = (next: Shown): void => {
    shownRef.current = next;
    setShown(next);
  };
  const spin = (next: Held | null): void => {
    rollingRef.current = next;
    setRolling(next);
  };

  /** Spielt ab, was ansteht, solange nichts rollt. */
  const playQueue = (): void => {
    for (;;) {
      // Nur ein echtes Rollen hält die Warteschlange an; „wartet auf den Server“ (alles false) nicht.
      if (rollingRef.current?.includes(true) === true) return;
      const message = queue.current.shift();
      if (message === undefined) return;
      const current = shownRef.current;
      if (message.type === 'scored') {
        if (current !== null) commitShown({ ...current, result: message.score });
        continue;
      }
      const { state, events, names, totals, round } = message;
      const fresh = current === null || current.round !== round;
      const effects = describe(fresh ? null : current.state, events, names, meRef.current);
      commitShown({
        state,
        names,
        totals,
        round,
        result: null,
        ...effects,
        status: effects.status || (fresh ? '' : current.status),
      });
      setPreview(null);
      const rolled = events.some((e) => e.type === 'rolled');
      if (rolled) {
        // Die gehaltenen Würfel bleiben liegen, alle anderen rollen.
        spin(
          effects.held === null ? new Array<boolean>(5).fill(true) : effects.held.map((h) => !h),
        );
      } else {
        spin(null);
      }
      // Nach dem eigenen Wurf bleibt die Auswahl der gehaltenen Würfel; sonst beginnt sie neu.
      if (!events.some((e) => e.type === 'rolled' && e.player === meRef.current)) {
        setSelection(NOTHING);
      }
    }
  };
  useEffect(
    () =>
      connection.subscribe((message: ServerMessage) => {
        if (message.type === 'error') {
          // Der Server hat die Absicht abgelehnt: wieder antippbar machen.
          if (rollingRef.current?.every((r) => !r) === true) spin(null);
          return;
        }
        if (message.type === 'preview') {
          const held = message.data;
          if (Array.isArray(held) && held.every((h) => typeof h === 'boolean')) {
            setPreview(held);
          }
          return;
        }
        const next = incoming(message);
        if (next === null) return;
        queue.current.push(next);
        playQueue();
      }),
    [connection],
  );

  // Das Rollen dauert so lange wie bei den Bots; danach geht es mit der Warteschlange weiter.
  useEffect(() => {
    if (rolling === null || !rolling.includes(true)) return;
    const timer = setTimeout(
      () => {
        spin(null);
        playQueue();
      },
      reducedMotion() ? 0 : tempoRef.current.rollMs,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [rolling]);

  // Die anderen sehen, welche Würfel gehalten werden, bevor gewürfelt wird (nur Anzeige).
  const state = shown?.state;
  const myTurn = state !== undefined && state.phase.kind !== 'gameOver' && state.current === me;
  useEffect(() => {
    if (myTurn && state.dice !== null) connection.send({ type: 'preview', data: selection.held });
  }, [selection.held, myTurn]);

  if (shown === null) return null;
  const commit = (action: Action): void => {
    connection.send({ type: 'action', action });
    setSelection(action.type === 'roll' ? { held: action.held, field: null } : NOTHING);
    // Bis die Antwort des Servers da ist, ist nichts mehr antippbar.
    spin(new Array<boolean>(5).fill(false));
  };
  return {
    state: shown.state,
    names: shown.names,
    totals: shown.totals,
    round: shown.round,
    result: shown.result,
    selection,
    setSelection,
    rolling,
    othersHeld: shown.state.current === me ? NOTHING.held : (preview ?? shown.held ?? NOTHING.held),
    status: shown.status,
    fresh: shown.fresh,
    commit,
  };
}
