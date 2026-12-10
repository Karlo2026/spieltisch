import { GameMenu } from '../../../ui/GameMenu.tsx';
import { TEMPOS, type Tempo } from '../session/tempo.ts';

interface MenuProps {
  readonly tempo: Tempo;
  readonly onTempo: (tempo: Tempo) => void;
  readonly onResume: () => void;
  readonly onRules: () => void;
  readonly onStats: () => void;
  readonly onEnd: () => void;
  /** Beschriftung des letzten Knopfs; online „Raum verlassen“. */
  readonly endLabel?: string;
}

export function Menu({
  tempo,
  onTempo,
  onResume,
  onRules,
  onStats,
  onEnd,
  endLabel = 'Sitzung beenden',
}: MenuProps) {
  return (
    <GameMenu
      entries={[
        { label: 'Weiterspielen', onClick: onResume, primary: true },
        { label: 'Regeln', onClick: onRules },
        { label: 'Statistik', onClick: onStats },
        { label: endLabel, onClick: onEnd },
      ]}
      tempos={TEMPOS}
      tempo={tempo}
      onTempo={onTempo}
    />
  );
}
