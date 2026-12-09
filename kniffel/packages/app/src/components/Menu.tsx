import type { Match } from '../session/match.ts';
import type { Tempo } from '../session/tempo.ts';
import { ScoreSheet } from './ScoreSheet.tsx';
import { TempoChoice } from './TempoChoice.tsx';

interface MenuProps {
  readonly match: Match;
  readonly tempo: Tempo;
  readonly onTempo: (tempo: Tempo) => void;
  readonly onResume: () => void;
  readonly onRules: () => void;
  readonly onStats: () => void;
  readonly onSimulation: () => void;
  readonly onEnd: () => void;
}

export function Menu({
  match,
  tempo,
  onTempo,
  onResume,
  onRules,
  onStats,
  onSimulation,
  onEnd,
}: MenuProps) {
  return (
    <div className="overlay" role="dialog" aria-label="Menü">
      <h2>Menü</h2>
      <ScoreSheet names={match.names} totals={match.board.totals} />
      <button type="button" className="main-button primary" onClick={onResume}>
        Weiterspielen
      </button>
      <button type="button" className="main-button" onClick={onRules}>
        Regeln
      </button>
      <button type="button" className="main-button" onClick={onStats}>
        Statistik
      </button>
      <button type="button" className="main-button" onClick={onSimulation}>
        Simulation
      </button>
      <button type="button" className="main-button" onClick={onEnd}>
        Sitzung beenden
      </button>
      <h2>Tempo</h2>
      <TempoChoice tempo={tempo} onChange={onTempo} />
    </div>
  );
}
