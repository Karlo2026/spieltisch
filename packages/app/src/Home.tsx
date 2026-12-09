import { GAMES } from './games.ts';

interface HomeProps {
  readonly onImport: () => void;
  /** Kennung des zuletzt gespielten Spiels; es ist vorausgewählt. */
  readonly last: string | null;
  readonly onOpen: (id: string) => void;
}

/** Läuft eine gespeicherte Kniffel-Partie? Sie liegt unter `kniffel.partie.v1`. */
function runningKniffel(): boolean {
  try {
    const raw = localStorage.getItem('kniffel.partie.v1');
    const match = raw === null ? null : (JSON.parse(raw) as { result?: unknown } | null);
    return match !== null && match.result === null;
  } catch {
    return false;
  }
}

/** Kleines Motiv je Spiel, in CSS gezeichnet. */
function Motif({ id }: { readonly id: string }) {
  if (id === 'kniffel') {
    return (
      <span className="motif motif-die" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((pip) => (
          <i key={pip} />
        ))}
      </span>
    );
  }
  return <span className="motif motif-card" aria-hidden="true" />;
}

/** Startseite: Spieleauswahl. */
export function Home({ last, onOpen, onImport }: HomeProps) {
  const resume = runningKniffel();
  return (
    <div className="home">
      <h1 className="home-title">Spieltisch</h1>
      <p className="home-subtitle">Was wird gespielt?</p>
      {resume ? (
        <button
          type="button"
          className="main-button primary"
          onClick={() => {
            onOpen('kniffel');
          }}
        >
          Kniffel weiterspielen
        </button>
      ) : null}
      <div className="game-list">
        {GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            className={`game-button${game.id === last ? ' selected' : ''}`}
            aria-current={game.id === last ? 'true' : undefined}
            autoFocus={game.id === last}
            onClick={() => {
              onOpen(game.id);
            }}
          >
            <Motif id={game.id} />
            <span className="game-text">
              <span className="game-name">{game.name}</span>
              <span className="game-tagline">{game.tagline}</span>
              {game.id === last ? <span className="game-last">Zuletzt gespielt</span> : null}
            </span>
          </button>
        ))}
      </div>
      <button type="button" className="text-button home-import" onClick={onImport}>
        Daten importieren
      </button>
    </div>
  );
}
