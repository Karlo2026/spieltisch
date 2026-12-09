import { createStore } from '@spieltisch/core';
import { lazy, Suspense, useMemo, useState, type ComponentType } from 'react';
import { GAMES } from './games.ts';
import type { GameProps } from './game-props.ts';
import { Home } from './Home.tsx';
import { ImportPage } from './ImportPage.tsx';

const store = createStore('spieltisch', () => localStorage);
const asId = (data: unknown): string | null =>
  typeof data === 'string' && GAMES.some((g) => g.id === data) ? data : null;

/** Eine Einladung `?raum=CODE` öffnet Blanko; ab Phase 5 nennt der Server das Spiel. */
function invitedGame(): string | null {
  return new URLSearchParams(window.location.search).has('raum') ? 'blanko' : null;
}

export function App() {
  const [open, setOpen] = useState<string | null>(invitedGame);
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

  const enter = (id: string): void => {
    store.save('zuletzt', id);
    setLast(id);
    setOpen(id);
  };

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
        onHome={() => {
          setOpen(null);
        }}
      />
    </Suspense>
  );
}
