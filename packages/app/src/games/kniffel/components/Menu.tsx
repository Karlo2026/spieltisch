import { GameMenu } from '../../../ui/GameMenu.tsx';
import { SessionSheet } from '../../../ui/SessionSheet.tsx';
import type { Match } from '../session/match.ts';
import { signed } from '../session/texts.ts';
import { TEMPOS, type Tempo } from '../session/tempo.ts';

interface MenuProps {
  readonly match: Match;
  readonly tempo: Tempo;
  readonly onTempo: (tempo: Tempo) => void;
  readonly onResume: () => void;
  readonly onRules: () => void;
  readonly onStats: () => void;
  readonly onSimulation: () => void;
  readonly onEnd: () => void;
  /** Zur Spieleauswahl; die Partie bleibt gespeichert. */
  readonly onHome: () => void;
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
  onHome,
}: MenuProps) {
  return (
    <GameMenu
      top={
        <SessionSheet
          label="Sitzungszettel"
          names={match.names}
          totals={match.board.totals}
          format={signed}
        />
      }
      entries={[
        { label: 'Weiterspielen', onClick: onResume, primary: true },
        { label: 'Regeln', onClick: onRules },
        { label: 'Statistik', onClick: onStats },
        { label: 'Simulation', onClick: onSimulation },
        { label: 'Spieleauswahl', onClick: onHome },
        { label: 'Sitzung beenden', onClick: onEnd },
      ]}
      tempos={TEMPOS}
      tempo={tempo}
      onTempo={onTempo}
    />
  );
}
