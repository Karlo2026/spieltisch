import type { ReactNode } from 'react';
import { TempoChoice, type TempoLike } from './TempoChoice.tsx';

interface MenuEntry {
  readonly label: string;
  readonly onClick: () => void;
  /** Der Knopf, den man meistens braucht. */
  readonly primary?: boolean;
}

interface GameMenuProps<T extends TempoLike> {
  /** Etwas über den Knöpfen, etwa der Sitzungszettel. */
  readonly top?: ReactNode;
  readonly entries: readonly MenuEntry[];
  readonly tempos: readonly T[];
  readonly tempo: T;
  readonly onTempo: (tempo: T) => void;
}

/** Das Menü während einer Sitzung: Knöpfe und Tempo. */
export function GameMenu<T extends TempoLike>({
  top,
  entries,
  tempos,
  tempo,
  onTempo,
}: GameMenuProps<T>) {
  return (
    <div className="overlay" role="dialog" aria-label="Menü">
      <h2>Menü</h2>
      {top}
      {entries.map((entry) => (
        <button
          key={entry.label}
          type="button"
          className={`main-button${entry.primary === true ? ' primary' : ''}`}
          onClick={entry.onClick}
        >
          {entry.label}
        </button>
      ))}
      <h2>Tempo</h2>
      <TempoChoice tempos={tempos} tempo={tempo} onChange={onTempo} />
    </div>
  );
}
