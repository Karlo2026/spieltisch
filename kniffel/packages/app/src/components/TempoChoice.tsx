import { TEMPOS, type Tempo } from '../session/tempo.ts';
import { Choices } from './Choices.tsx';

interface TempoChoiceProps {
  readonly tempo: Tempo;
  readonly onChange: (tempo: Tempo) => void;
}

export function TempoChoice({ tempo, onChange }: TempoChoiceProps) {
  return (
    <Choices
      label="Tempo"
      options={TEMPOS.map((t) => ({ value: t, label: t.label }))}
      value={tempo}
      onChange={onChange}
    />
  );
}
