import { useEffect, useState } from 'react';
import type { Rng } from '@spieltisch/core';
import type { Action, Category, Held, PlayerId } from '@kniffel/engine';
import type { ChooseAction } from './bot-client.ts';
import { NOTHING, type Selection } from './interaction.ts';
import { advance, HUMAN, type Match } from './match.ts';
import type { Tempo } from './tempo.ts';
import { entryText, holdText } from './texts.ts';

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Fresh {
  readonly player: PlayerId;
  readonly category: Category;
}

interface Options {
  readonly match: Match;
  readonly rng: Rng;
  readonly tempo: Tempo;
  /** Menü oder eine Seite ist offen: Die Bots warten. */
  readonly paused: boolean;
  readonly choose: ChooseAction;
  readonly onChange: (match: Match) => void;
}

/** Ablauf am Tisch: führt Aktionen aus, lässt die Bots ziehen und taktet die Animationen. */
export function useTurns({ match, rng, tempo, paused, choose, onChange }: Options) {
  const [selection, setSelection] = useState<Selection>(NOTHING);
  /** Welche Würfel gerade rollen. */
  const [rolling, setRolling] = useState<Held | null>(null);
  const [botHeld, setBotHeld] = useState<Held>(NOTHING.held);
  const [status, setStatus] = useState('');
  const [fresh, setFresh] = useState<Fresh | null>(null);

  const commit = (action: Action): void => {
    const { match: next, events } = advance(match, action, rng);
    for (const event of events) {
      const text = entryText(match.names, event);
      if (text !== null) setStatus(text);
      if ((event.type === 'scored' || event.type === 'struck') && event.player !== HUMAN) {
        setFresh({ player: event.player, category: event.category });
      }
    }
    if (action.type === 'roll') {
      setRolling(action.held.map((held) => !held));
      setSelection({ held: action.held, field: null });
      setBotHeld(action.held);
    } else {
      setSelection(NOTHING);
      setBotHeld(NOTHING.held);
    }
    onChange(next);
  };

  useEffect(() => {
    if (rolling === null) return;
    const timer = setTimeout(
      () => {
        setRolling(null);
      },
      reducedMotion() ? 0 : tempo.rollMs,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [rolling, tempo]);

  useEffect(() => {
    const { state } = match;
    if (paused || rolling !== null) return;
    if (state.phase.kind === 'gameOver' || state.current === HUMAN) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const run = { cancelled: false };
    // Als Funktion, weil sich der Wert während jedes `await` ändern kann.
    const stopped = (): boolean => run.cancelled;
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timers.push(setTimeout(resolve, ms));
      });

    const play = async (): Promise<void> => {
      const [action] = await Promise.all([choose(match.profile, state), wait(tempo.botPauseMs)]);
      if (stopped()) return;
      // Halten sichtbar machen, bevor gewürfelt wird.
      if (action.type === 'roll' && action.held.includes(true) && state.dice !== null) {
        setBotHeld(action.held);
        setStatus(holdText(match.names[state.current] ?? '', state.dice, action.held));
        await wait(tempo.botPauseMs);
        if (stopped()) return;
      } else if (action.type === 'roll') {
        setStatus(`${match.names[state.current] ?? ''} würfelt.`);
      }
      commit(action);
    };
    void play();
    return () => {
      run.cancelled = true;
      for (const timer of timers) clearTimeout(timer);
    };
    // `commit` hängt nur an `match` und `rng`, die hier schon Auslöser sind.
  }, [match, paused, rolling, tempo, choose]);

  return { selection, setSelection, rolling, botHeld, status, fresh, commit };
}
