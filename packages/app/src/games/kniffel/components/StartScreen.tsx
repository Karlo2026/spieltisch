import { useState } from 'react';
import type { Level } from '@kniffel/bots';
import { MAX_BOTS } from '../session/match.ts';
import { nearestLevel } from '../session/rating.ts';
import { Choices } from '../../../ui/Choices.tsx';
import { TempoChoice } from '../../../ui/TempoChoice.tsx';
import { TEMPOS, type Tempo } from '../session/tempo.ts';

interface StartScreenProps {
  readonly levels: readonly Level[];
  /** Aktuelle Spielerstärke, angezeigt und Grundlage für „Dynamisch“. */
  readonly rating: number;
  readonly tempo: Tempo;
  readonly onTempo: (tempo: Tempo) => void;
  /** `null` heißt „Dynamisch“. */
  readonly onStart: (level: Level | null, bots: number) => void;
  readonly onRules: () => void;
  readonly onStats: () => void;
  readonly onSimulation: () => void;
  /** Null, wenn kein Mehrspieler-Server eingerichtet ist. */
  readonly onOnline: (() => void) | null;
  /** Zurück zur Spieleauswahl. */
  readonly onHome: () => void;
}

const BOT_COUNTS = Array.from({ length: MAX_BOTS }, (_, i) => ({
  value: i + 1,
  label: String(i + 1),
}));

export function StartScreen({
  levels,
  rating,
  tempo,
  onTempo,
  onStart,
  onRules,
  onStats,
  onSimulation,
  onOnline,
  onHome,
}: StartScreenProps) {
  const [bots, setBots] = useState(1);
  const [choice, setChoice] = useState<Level | null>(levels[1] ?? levels[0] ?? null);
  const near = nearestLevel(levels, rating);
  return (
    <div className="screen start">
      <h1 className="title">Kniffel</h1>
      <p className="subtitle">Fünf Würfel, dreizehn Felder, ein Block.</p>
      <h2>Gegner</h2>
      <Choices label="Zahl der Gegner" options={BOT_COUNTS} value={bots} onChange={setBots} />
      <h2>Stufe</h2>
      <Choices
        label="Stufe"
        options={[
          ...levels.map((l): { value: Level | null; label: string } => ({
            value: l,
            label: l.label,
          })),
          { value: null, label: 'Dynamisch' },
        ]}
        value={choice}
        onChange={setChoice}
      />
      <p className="hint-text">
        Deine Stärke: {Math.round(rating)}
        {near === undefined ? '' : ` (etwa ${near.label})`}.
        {choice === null ? ' Dynamisch wählt jede Partie Gegner, die so stark sind wie du.' : ''}
      </p>
      <h2>Tempo</h2>
      <TempoChoice tempos={TEMPOS} tempo={tempo} onChange={onTempo} />
      <div className="button-row go">
        <button type="button" className="text-button" onClick={onHome}>
          Spiele
        </button>
        {onOnline === null ? null : (
          <button type="button" className="text-button" onClick={onOnline}>
            Online spielen
          </button>
        )}
        <button type="button" className="text-button" onClick={onRules}>
          Regeln
        </button>
        <button type="button" className="text-button" onClick={onStats}>
          Statistik
        </button>
        <button type="button" className="text-button" onClick={onSimulation}>
          Simulation
        </button>
      </div>
      <div className="main-button-area">
        <button
          type="button"
          className="main-button primary"
          onClick={() => {
            onStart(choice, bots);
          }}
        >
          Spiel starten
        </button>
      </div>
    </div>
  );
}
