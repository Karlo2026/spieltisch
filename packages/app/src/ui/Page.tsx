import type { ReactNode } from 'react';

interface PageProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly onBack: () => void;
  /** Fußzeile über „Zurück“. */
  readonly note?: string;
}

/** Seite über dem Spiel (Regeln, Statistik, Simulation) mit „Zurück“. */
export function Page({ title, children, onBack, note }: PageProps) {
  return (
    <div className="overlay page">
      <h2>{title}</h2>
      {children}
      {note === undefined ? null : <p className="muted">{note}</p>}
      <button type="button" className="main-button" onClick={onBack}>
        Zurück
      </button>
    </div>
  );
}
