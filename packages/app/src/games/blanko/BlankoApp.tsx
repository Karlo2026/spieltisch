import type { GameProps } from '../../game-props.ts';
import { useEffect, useRef, useState } from 'react';
import { GameScreen } from './components/GameScreen.tsx';
import { Menu } from './components/Menu.tsx';
import { BlankoOnline } from './components/BlankoOnline.tsx';
import { OnlineStart } from '../../online/OnlineStart.tsx';
import { RulesPage } from './components/RulesPage.tsx';
import { StartScreen } from './components/StartScreen.tsx';
import { StatsPage } from './components/StatsPage.tsx';
import type { ProfileFile } from '@blanko/bots';
import { loadAppProfiles } from './profiles.ts';
import {
  loadOnline,
  saveOnline,
  SERVER_URL,
  type Entry,
  type OnlineMemory,
} from '../../online/online.ts';
import { initialRating, loadRating, saveRating, type PlayerRating } from './session/rating.ts';
import type { SessionMode } from './session/session.ts';
import { loadTempo, saveTempo, type Tempo } from './session/tempo.ts';
import { addRound, addSession, loadStats, saveStats, type Stats } from './session/stats.ts';

type Game =
  | {
      readonly kind: 'local';
      readonly mode: SessionMode;
      readonly botCount: number;
      readonly id: number;
    }
  | { readonly kind: 'online'; readonly entry: Entry; readonly id: number };

type Overlay = 'menu' | 'rules' | 'stats' | null;

interface Loaded {
  readonly profiles: ProfileFile;
  readonly rating: PlayerRating;
}

export function BlankoApp({ onHome, invite = '' }: GameProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  /** Die Online-Startseite ist offen; nach einem Online-Spiel geht es dorthin zurück. */
  const [onlineStart, setOnlineStart] = useState(invite !== '');
  const [onlineMemory, setOnlineMemory] = useState<OnlineMemory>(() =>
    loadOnline(localStorage, 'blanko'),
  );
  const [overlay, setOverlay] = useState<Overlay>(null);
  /** Hierüber verlässt das Menü den Online-Raum endgültig (siehe `OnlineRoom`). */
  const leaveRef = useRef<(() => void) | null>(null);
  const [stats, setStats] = useState<Stats>(() => loadStats(localStorage));
  const [tempo, setTempo] = useState<Tempo>(() => loadTempo(localStorage));
  const changeTempo = (next: Tempo): void => {
    saveTempo(localStorage, next);
    setTempo(next);
  };

  useEffect(() => {
    loadAppProfiles().then(
      (profiles) => {
        setLoaded({ profiles, rating: loadRating(localStorage, initialRating(profiles.levels)) });
      },
      (e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
      },
    );
  }, []);

  const updateStats = (change: (stats: Stats) => Stats): void => {
    setStats((current) => {
      const next = change(current);
      saveStats(localStorage, next);
      return next;
    });
  };

  if (error !== null)
    return <p className="error">Die Gegner konnten nicht geladen werden: {error}</p>;
  if (loaded === null) return null;
  const { profiles, rating } = loaded;

  const changeRating = (next: PlayerRating): void => {
    saveRating(localStorage, next);
    setLoaded({ profiles, rating: next });
  };
  const back = (): void => {
    setOverlay(game === null ? null : 'menu');
  };
  const rememberOnline = (next: OnlineMemory): void => {
    saveOnline(localStorage, 'blanko', next);
    setOnlineMemory(next);
  };
  const toMenu = (): void => {
    setOverlay('menu');
  };
  const endGame = (): void => {
    setGame(null);
  };
  return (
    <>
      {game === null && onlineStart && SERVER_URL !== null ? (
        <OnlineStart
          game="blanko"
          gameName="Blanko"
          invitedTo={invite}
          memory={onlineMemory}
          onEnter={(entry, name) => {
            rememberOnline({ ...onlineMemory, name });
            setGame({ kind: 'online', entry, id: Date.now() });
          }}
          onBack={() => {
            setOnlineStart(false);
          }}
        />
      ) : null}
      {game === null && !onlineStart ? (
        <StartScreen
          levels={profiles.levels}
          rating={rating.rating}
          tempo={tempo}
          onTempo={changeTempo}
          onStart={(mode, botCount) => {
            updateStats(addSession);
            setGame({ kind: 'local', mode, botCount, id: Date.now() });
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
        />
      ) : null}
      {game?.kind === 'online' && SERVER_URL !== null ? (
        <BlankoOnline
          key={game.id}
          serverUrl={SERVER_URL}
          entry={game.entry}
          tempo={tempo}
          onSeat={(seat) => {
            setOnlineMemory((current) => {
              const next = { ...current, seat };
              saveOnline(localStorage, 'blanko', next);
              return next;
            });
          }}
          onMenu={toMenu}
          onEnd={endGame}
          leaveRef={leaveRef}
        />
      ) : null}
      {game?.kind === 'local' ? (
        <GameScreen
          key={game.id}
          mode={game.mode}
          botCount={game.botCount}
          tempo={tempo}
          ladder={profiles.ladder}
          rating={rating}
          onRatingChange={changeRating}
          onRoundScored={(key, points, won) => {
            updateStats((s) => addRound(s, key, points, won));
          }}
          onMenu={toMenu}
          onEnd={endGame}
        />
      ) : null}
      {overlay === 'menu' ? (
        <Menu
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
          endLabel={game?.kind === 'online' ? 'Raum verlassen' : undefined}
          onEnd={() => {
            setOverlay(null);
            if (game?.kind === 'online' && leaveRef.current !== null) leaveRef.current();
            else setGame(null);
          }}
        />
      ) : null}
      {overlay === 'rules' ? <RulesPage onBack={back} /> : null}
      {overlay === 'stats' ? (
        <StatsPage stats={stats} levels={profiles.levels} rating={rating.rating} onBack={back} />
      ) : null}
    </>
  );
}
