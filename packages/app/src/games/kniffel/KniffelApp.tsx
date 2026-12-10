import type { GameProps } from '../../game-props.ts';
import { useEffect, useRef, useState } from 'react';
import { createRng } from '@spieltisch/core';
import { GameMenu } from '../../ui/GameMenu.tsx';
import { OnlineStart } from '../../online/OnlineStart.tsx';
import {
  loadOnline,
  saveOnline,
  SERVER_URL,
  type Entry,
  type OnlineMemory,
} from '../../online/online.ts';
import { loadAssets, type Assets } from './assets.ts';
import { KniffelOnline } from './components/KniffelOnline.tsx';
import { GameScreen } from './components/GameScreen.tsx';
import { Menu } from './components/Menu.tsx';
import { RulesPage } from './components/RulesPage.tsx';
import { StartScreen } from './components/StartScreen.tsx';
import { SimulationPage } from './components/SimulationPage.tsx';
import { StatsPage } from './components/StatsPage.tsx';
import { addRecord, parseRecords } from './session/sim-store.ts';
import type { SimRecord } from './session/sim-run.ts';
import { createBotClient, type ChooseAction } from './session/bot-client.ts';
import { createMatch, DYNAMIC, nextGame, parseMatch, type Match } from './session/match.ts';
import { chooseOpponent, initialRating, parseRating, updateRating } from './session/rating.ts';
import { addGame, EMPTY_STATS, parseStats } from './session/stats.ts';
import { load, save } from './session/storage.ts';
import type { PlayerRating } from './session/rating.ts';
import { TEMPOS, tempoById, type Tempo } from './session/tempo.ts';

type Overlay = 'menu' | 'rules' | 'stats' | 'simulation' | null;
type Loaded = Assets & { readonly choose: ChooseAction };

export function KniffelApp({ onHome, invite = '' }: GameProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Eine gespeicherte Partie geht nach dem Neustart direkt weiter.
  const [match, setMatch] = useState<Match | null>(() => load('partie', parseMatch, null));
  const [stats, setStats] = useState(() => load('statistik', parseStats, EMPTY_STATS));
  const [tempo, setTempo] = useState(() => load('tempo', tempoById, tempoById(null)));
  const [rating, setRating] = useState<PlayerRating | null>(() =>
    load('staerke', parseRating, null),
  );
  const [records, setRecords] = useState<SimRecord[]>(() => load('simulationen', parseRecords, []));
  const [overlay, setOverlay] = useState<Overlay>(null);
  /** Hierüber verlässt das Menü den Online-Raum endgültig (siehe `OnlineRoom`). */
  const leaveRef = useRef<(() => void) | null>(null);
  /** Online-Sitzung, wenn eine läuft; sie ersetzt den lokalen Tisch. */
  const [online, setOnline] = useState<{ readonly entry: Entry; readonly id: number } | null>(null);
  /** Die Online-Startseite ist offen; ein Einladungslink öffnet sie gleich. */
  const [onlineStart, setOnlineStart] = useState(invite !== '');
  const [onlineMemory, setOnlineMemory] = useState<OnlineMemory>(() =>
    loadOnline(localStorage, 'kniffel'),
  );
  const [rng] = useState(() => createRng(crypto.getRandomValues(new Uint32Array(1))[0] ?? 1));

  useEffect(() => {
    loadAssets().then(
      (assets) => {
        setLoaded({ ...assets, choose: createBotClient(assets.table) });
      },
      (e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
      },
    );
  }, []);

  if (error !== null)
    return <p className="error">Die Gegner konnten nicht geladen werden: {error}</p>;
  if (loaded === null) return null;
  const { levels, ladder } = loaded.profiles;
  const strength = rating ?? initialRating(levels);
  const dynamic = match?.level === DYNAMIC;

  const changeMatch = (next: Match | null): void => {
    // Statistik genau beim Übergang zum Partieende buchen, nicht beim Wiederladen.
    let stored = next;
    if (next !== null && next.result !== null && match?.result === null) {
      const updated = addGame(stats, next);
      save('statistik', updated);
      setStats(updated);
      // Die Stärke wird auch bei fester Stufe fortgeschrieben.
      const rated = updateRating(strength, next.result, next.profile.rating ?? strength.rating);
      save('staerke', rated);
      setRating(rated);
      stored = { ...next, ratingChange: rated.rating - strength.rating };
    }
    save('partie', stored);
    setMatch(stored);
  };
  const changeTempo = (next: Tempo): void => {
    save('tempo', next.id);
    setTempo(next);
  };
  const back = (): void => {
    setOverlay(match === null && online === null ? null : 'menu');
  };

  const rememberOnline = (next: OnlineMemory): void => {
    saveOnline(localStorage, 'kniffel', next);
    setOnlineMemory(next);
  };

  return (
    <>
      {online === null && onlineStart && SERVER_URL !== null ? (
        <OnlineStart
          game="kniffel"
          gameName="Kniffel"
          invitedTo={invite}
          memory={onlineMemory}
          onEnter={(entry, name) => {
            rememberOnline({ ...onlineMemory, name });
            setOnline({ entry, id: Date.now() });
          }}
          onBack={() => {
            setOnlineStart(false);
          }}
        />
      ) : null}
      {online !== null && SERVER_URL !== null ? (
        <KniffelOnline
          key={online.id}
          serverUrl={SERVER_URL}
          entry={online.entry}
          tempo={tempo}
          onSeat={(seat) => {
            setOnlineMemory((current) => {
              const next = { ...current, seat };
              saveOnline(localStorage, 'kniffel', next);
              return next;
            });
          }}
          onMenu={() => {
            setOverlay('menu');
          }}
          onEnd={() => {
            setOnline(null);
            setOverlay(null);
          }}
          leaveRef={leaveRef}
        />
      ) : null}
      {online === null && !onlineStart && match === null ? (
        <StartScreen
          levels={levels}
          rating={strength.rating}
          tempo={tempo}
          onTempo={changeTempo}
          onStart={(level, bots) => {
            const profile = level?.profile ?? chooseOpponent(ladder, strength.rating, bots + 1);
            changeMatch(createMatch(level?.key ?? DYNAMIC, profile, bots, rng));
          }}
          onOnline={
            SERVER_URL === null
              ? null
              : () => {
                  setOnlineStart(true);
                }
          }
          onHome={onHome}
          onRules={() => {
            setOverlay('rules');
          }}
          onStats={() => {
            setOverlay('stats');
          }}
          onSimulation={() => {
            setOverlay('simulation');
          }}
        />
      ) : null}
      {online === null && !onlineStart && match !== null ? (
        <GameScreen
          match={match}
          rng={rng}
          tempo={tempo}
          rating={strength}
          nextOpponent={
            dynamic ? chooseOpponent(ladder, strength.rating, match.names.length).rating : null
          }
          paused={overlay !== null}
          choose={loaded.choose}
          onChange={changeMatch}
          onMenu={() => {
            setOverlay('menu');
          }}
          onNext={() => {
            // Im dynamischen Modus sucht die neue Stärke die nächsten Gegner aus.
            const profile = dynamic
              ? chooseOpponent(ladder, strength.rating, match.names.length)
              : match.profile;
            changeMatch(nextGame(match, profile, rng));
          }}
        />
      ) : null}
      {overlay === 'menu' && online !== null ? (
        <GameMenu
          entries={[
            {
              label: 'Weiterspielen',
              onClick: () => {
                setOverlay(null);
              },
              primary: true,
            },
            {
              label: 'Regeln',
              onClick: () => {
                setOverlay('rules');
              },
            },
            {
              label: 'Raum verlassen',
              onClick: () => {
                setOverlay(null);
                if (leaveRef.current !== null) leaveRef.current();
                else setOnline(null);
              },
            },
          ]}
          tempos={TEMPOS}
          tempo={tempo}
          onTempo={changeTempo}
        />
      ) : null}
      {overlay === 'menu' && match !== null && online === null ? (
        <Menu
          match={match}
          tempo={tempo}
          onTempo={changeTempo}
          onResume={() => {
            setOverlay(null);
          }}
          onRules={() => {
            setOverlay('rules');
          }}
          onStats={() => {
            setOverlay('stats');
          }}
          onSimulation={() => {
            setOverlay('simulation');
          }}
          onHome={onHome}
          onEnd={() => {
            changeMatch(null);
            setOverlay(null);
          }}
        />
      ) : null}
      {overlay === 'simulation' ? (
        <SimulationPage
          levels={levels}
          table={loaded.table}
          stats={stats}
          records={records}
          onRecord={(record) => {
            const next = addRecord(records, record);
            save('simulationen', next);
            setRecords(next);
          }}
          onBack={back}
        />
      ) : null}
      {overlay === 'rules' ? <RulesPage onBack={back} /> : null}
      {overlay === 'stats' ? <StatsPage stats={stats} levels={levels} onBack={back} /> : null}
    </>
  );
}
