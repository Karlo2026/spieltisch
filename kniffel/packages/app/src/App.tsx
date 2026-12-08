import { useEffect, useState } from 'react';
import { createRng } from '@kniffel/engine';
import { loadAssets, type Assets } from './assets.ts';
import { GameScreen } from './components/GameScreen.tsx';
import { Menu } from './components/Menu.tsx';
import { RulesPage } from './components/RulesPage.tsx';
import { StartScreen } from './components/StartScreen.tsx';
import { StatsPage } from './components/StatsPage.tsx';
import { createBotClient, type ChooseAction } from './session/bot-client.ts';
import { createMatch, parseMatch, type Match } from './session/match.ts';
import { addGame, EMPTY_STATS, parseStats } from './session/stats.ts';
import { load, save } from './session/storage.ts';
import { tempoById, type Tempo } from './session/tempo.ts';

type Overlay = 'menu' | 'rules' | 'stats' | null;
type Loaded = Assets & { readonly choose: ChooseAction };

export function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Eine gespeicherte Partie geht nach dem Neustart direkt weiter.
  const [match, setMatch] = useState<Match | null>(() => load('partie', parseMatch, null));
  const [stats, setStats] = useState(() => load('statistik', parseStats, EMPTY_STATS));
  const [tempo, setTempo] = useState(() => load('tempo', tempoById, tempoById(null)));
  const [overlay, setOverlay] = useState<Overlay>(null);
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
  const { levels } = loaded.profiles;

  const changeMatch = (next: Match | null): void => {
    // Statistik genau beim Übergang zum Partieende buchen, nicht beim Wiederladen.
    if (next !== null && next.result !== null && match?.result === null) {
      const updated = addGame(stats, next);
      save('statistik', updated);
      setStats(updated);
    }
    save('partie', next);
    setMatch(next);
  };
  const changeTempo = (next: Tempo): void => {
    save('tempo', next.id);
    setTempo(next);
  };
  const back = (): void => {
    setOverlay(match === null ? null : 'menu');
  };

  return (
    <>
      {match === null ? (
        <StartScreen
          levels={levels}
          tempo={tempo}
          onTempo={changeTempo}
          onStart={(level, bots) => {
            changeMatch(createMatch(level.key, level.profile, bots, rng));
          }}
          onRules={() => {
            setOverlay('rules');
          }}
          onStats={() => {
            setOverlay('stats');
          }}
        />
      ) : (
        <GameScreen
          match={match}
          rng={rng}
          tempo={tempo}
          paused={overlay !== null}
          choose={loaded.choose}
          onChange={changeMatch}
          onMenu={() => {
            setOverlay('menu');
          }}
        />
      )}
      {overlay === 'menu' && match !== null ? (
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
          onEnd={() => {
            changeMatch(null);
            setOverlay(null);
          }}
        />
      ) : null}
      {overlay === 'rules' ? <RulesPage onBack={back} /> : null}
      {overlay === 'stats' ? <StatsPage stats={stats} levels={levels} onBack={back} /> : null}
    </>
  );
}
