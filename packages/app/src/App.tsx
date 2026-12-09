import { createStore } from '@spieltisch/core';
import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from 'react';
import { GAMES } from './games.ts';
import type { GameProps } from './game-props.ts';
import { Home } from './Home.tsx';
import { ImportPage } from './ImportPage.tsx';
import { lookupRoom } from './online/lookup.ts';
import { roomFromSearch, SERVER_URL } from './online/online.ts';

const store = createStore('spieltisch', () => localStorage);
const asId = (data: unknown): string | null =>
  typeof data === 'string' && GAMES.some((g) => g.id === data) ? data : null;

/** Ein Einladungslink `?raum=CODE`, sofern es einen Server gibt; danach verschwindet er aus der Adresse. */
function takeInvite(): string | null {
  const room = SERVER_URL === null ? null : roomFromSearch(window.location.search);
  if (room !== null) window.history.replaceState(null, '', window.location.pathname);
  return room;
}

export function App() {
  const [open, setOpen] = useState<string | null>(null);
  /** Eingeladen in einen Raum: erst fragt die Hülle den Server, welches Spiel dort läuft. */
  const [invitation, setInvitation] = useState<{ room: string; problem: string | null } | null>(
    () => {
      const room = takeInvite();
      return room === null ? null : { room, problem: null };
    },
  );
  /** Raumcode, den das geöffnete Spiel für seine Online-Startseite bekommt. */
  const [invite, setInvite] = useState('');
  const [importing, setImporting] = useState(false);
  /** Zählt Importe, damit die Spieleauswahl den Speicher neu liest. */
  const [imports, setImports] = useState(0);
  const [last, setLast] = useState(() => store.load('zuletzt', asId, null));
  // Jedes Spiel wird einmal als lazy-Komponente angelegt und erst beim Öffnen geladen.
  const screens = useMemo(
    () =>
      new Map<string, ComponentType<GameProps>>(GAMES.map((game) => [game.id, lazy(game.load)])),
    [],
  );
  const Screen = open === null ? undefined : screens.get(open);

  const waiting = invitation?.problem === null ? invitation.room : null;
  useEffect(() => {
    if (waiting === null || SERVER_URL === null) return;
    const controller = new AbortController();
    lookupRoom(SERVER_URL, waiting, controller.signal).then(
      (game) => {
        if (!GAMES.some((g) => g.id === game)) {
          setInvitation({ room: waiting, problem: 'Dieses Spiel kennt diese App noch nicht.' });
          return;
        }
        setInvitation(null);
        setInvite(waiting);
        store.save('zuletzt', game);
        setLast(game);
        setOpen(game);
      },
      (error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setInvitation({
          room: waiting,
          problem: error instanceof Error ? error.message : 'Die Einladung geht nicht.',
        });
      },
    );
    return () => {
      controller.abort();
    };
  }, [waiting]);

  const enter = (id: string): void => {
    setInvite('');
    store.save('zuletzt', id);
    setLast(id);
    setOpen(id);
  };

  if (invitation !== null) {
    return (
      <div className="home">
        <h1 className="home-title">Spieltisch</h1>
        <p className="home-subtitle">
          {invitation.problem === null ? `Suche Tisch ${invitation.room} …` : invitation.problem}
        </p>
        {invitation.problem === null ? (
          <p className="import-help">
            Der Server schläft manchmal; Aufwachen dauert bis zu einer Minute.
          </p>
        ) : null}
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setInvitation(null);
          }}
        >
          {invitation.problem === null ? 'Abbrechen' : 'Zur Spieleauswahl'}
        </button>
      </div>
    );
  }
  if (importing) {
    return (
      <ImportPage
        onBack={() => {
          setImporting(false);
        }}
        onImported={() => {
          setLast(store.load('zuletzt', asId, null));
          setImports((count) => count + 1);
        }}
      />
    );
  }
  if (Screen === undefined) {
    return (
      <Home
        key={imports}
        last={last}
        onOpen={enter}
        onImport={() => {
          setImporting(true);
        }}
      />
    );
  }
  return (
    <Suspense fallback={<p className="loading">Lade …</p>}>
      <Screen
        invite={invite}
        onHome={() => {
          setOpen(null);
          setInvite('');
        }}
      />
    </Suspense>
  );
}
