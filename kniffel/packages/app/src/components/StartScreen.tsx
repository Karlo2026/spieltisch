import { useState } from 'react';
import type { Level } from '@kniffel/bots';
import { MAX_BOTS } from '../session/match.ts';
import type { Tempo } from '../session/tempo.ts';
import { Choices } from './Choices.tsx';
import { TempoChoice } from './TempoChoice.tsx';

interface StartScreenProps {
  readonly levels: readonly Level[];
  readonly tempo: Tempo;
  readonly onTempo: (tempo: Tempo) => void;
  readonly onStart: (level: Level, bots: number) => void;
  readonly onRules: () => void;
  readonly onStats: () => void;
}

const BOT_COUNTS = Array.from({ length: MAX_BOTS }, (_, i) => ({
  value: i + 1,
  label: String(i + 1),
}));

export function StartScreen({
  levels,
  tempo,
  onTempo,
  onStart,
  onRules,
  onStats,
}: StartScreenProps) {
  const [bots, setBots] = useState(1);
  const [level, setLevel] = useState(levels[1] ?? levels[0]);
  return (
    <div className="screen start">
      <h1 className="title">Kniffel</h1>
      <p className="subtitle">Fünf Würfel, dreizehn Felder, ein Block.</p>
      <h2>Gegner</h2>
      <Choices label="Zahl der Gegner" options={BOT_COUNTS} value={bots} onChange={setBots} />
      <h2>Stufe</h2>
      <Choices
        label="Stufe"
        options={levels.map((l) => ({ value: l, label: l.label }))}
        value={level}
        onChange={setLevel}
      />
      <h2>Tempo</h2>
      <TempoChoice tempo={tempo} onChange={onTempo} />
      <div className="button-row go">
        <button type="button" className="text-button" onClick={onRules}>
          Regeln
        </button>
        <button type="button" className="text-button" onClick={onStats}>
          Statistik
        </button>
      </div>
      <div className="main-button-area">
        <button
          type="button"
          className="main-button primary"
          disabled={level === undefined}
          onClick={() => {
            if (level !== undefined) onStart(level, bots);
          }}
        >
          Spiel starten
        </button>
      </div>
    </div>
  );
}
