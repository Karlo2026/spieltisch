import { useState } from 'react';
import type { Level } from '@blanko/bots';
import { nearestLevel } from '../session/rating.ts';
import { MAX_BOTS, type SessionMode } from '../session/session.ts';
import { Choices } from '../../../ui/Choices.tsx';
import { TempoChoice } from '../../../ui/TempoChoice.tsx';
import { TEMPOS, type Tempo } from '../session/tempo.ts';

interface StartScreenProps {
  readonly levels: readonly Level[];
  /** Aktuelle Spielerwertung, angezeigt und Grundlage für den dynamischen Modus. */
  readonly rating: number;
  readonly tempo: Tempo;
  readonly onTempo: (tempo: Tempo) => void;
  readonly onStart: (mode: SessionMode, botCount: number) => void;
  /** Null, wenn kein Mehrspieler-Server eingerichtet ist. */
  readonly onOnline: (() => void) | null;
  readonly onRules: () => void;
  readonly onStats: () => void;
  /** Zurück zur Spieleauswahl. */
  readonly onHome: () => void;
}

const BOT_COUNTS = Array.from({ length: MAX_BOTS }, (_, i) => i + 1);
const DYNAMIC = 'dynamisch';

/** Vor der Sitzung: Zahl der Gegner und Stufe wählen. */
export function StartScreen({
  levels,
  rating,
  tempo,
  onTempo,
  onStart,
  onOnline,
  onRules,
  onStats,
  onHome,
}: StartScreenProps) {
  const [botCount, setBotCount] = useState(3);
  const [levelId, setLevelId] = useState(levels[1]?.level ?? levels[0]?.level ?? '');
  const level = levels.find((l) => l.level === levelId);
  const mode: SessionMode | null =
    levelId === DYNAMIC
      ? { kind: 'dynamic' }
      : level === undefined
        ? null
        : { kind: 'fixed', level };
  const near = nearestLevel(levels, rating);
  return (
    <div className="screen start">
      <p className="title">Blanko</p>
      <p className="subtitle">Wer am Ende am wenigsten vor sich liegen hat, gewinnt.</p>
      <h2>Gegner</h2>
      <Choices
        label="Zahl der Gegner"
        options={BOT_COUNTS.map((count) => ({ value: count, label: String(count) }))}
        value={botCount}
        onChange={setBotCount}
      />
      <h2>Stufe</h2>
      <Choices
        label="Stufe"
        options={[
          ...levels.map((l) => ({ value: l.level, label: l.label })),
          { value: DYNAMIC, label: 'Dynamisch' },
        ]}
        value={levelId}
        onChange={setLevelId}
      />
      <p className="hint-text">
        Deine Stärke: {Math.round(rating)}
        {near === undefined ? '' : ` (etwa ${near.label})`}.
        {levelId === DYNAMIC ? ' Dynamisch wählt jede Runde Gegner, die so stark sind wie du.' : ''}
      </p>
      <h2>Tempo</h2>
      <TempoChoice tempos={TEMPOS} tempo={tempo} onChange={onTempo} />
      <div className="button-row go">
        <button type="button" className="text-button" onClick={onHome}>
          Spiele
        </button>
        <button type="button" className="text-button" onClick={onRules}>
          Regeln
        </button>
        <button type="button" className="text-button" onClick={onStats}>
          Statistik
        </button>
        {onOnline === null ? null : (
          <button type="button" className="text-button" onClick={onOnline}>
            Online spielen
          </button>
        )}
      </div>
      <div className="main-button-area">
        <button
          type="button"
          className="main-button primary"
          disabled={mode === null}
          onClick={() => {
            if (mode !== null) onStart(mode, botCount);
          }}
        >
          Spiel starten
        </button>
      </div>
    </div>
  );
}
