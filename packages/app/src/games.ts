import type { ComponentType } from 'react';
import type { GameProps } from './game-props.ts';

/** Ein Spiel in der Spieleauswahl. Für ein neues Spiel kommt hier eine Zeile dazu. */
export interface GameEntry {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  /** Erst beim Öffnen laden, samt eigenem Stylesheet. */
  readonly load: () => Promise<{ readonly default: ComponentType<GameProps> }>;
}

export const GAMES: readonly GameEntry[] = [
  {
    id: 'blanko',
    name: 'Blanko',
    tagline: 'Kartenspiel, wer am Ende am wenigsten vor sich liegen hat, gewinnt',
    load: () => import('./games/blanko/entry.tsx'),
  },
  {
    id: 'kniffel',
    name: 'Kniffel',
    tagline: 'Würfelspiel mit dem Block, dreimal würfeln, ein Feld füllen',
    load: () => import('./games/kniffel/entry.tsx'),
  },
];
