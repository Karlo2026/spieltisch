import { Choices } from './Choices.tsx';

/** Ein Tempo: Name und, je Spiel verschieden, die Zeiten. */
export interface TempoLike {
  readonly id: string;
  readonly label: string;
}

interface TempoChoiceProps<T extends TempoLike> {
  readonly tempos: readonly T[];
  readonly tempo: T;
  readonly onChange: (tempo: T) => void;
}

/** Wahl zwischen ruhigem, normalem und schnellem Spieltempo. */
export function TempoChoice<T extends TempoLike>({ tempos, tempo, onChange }: TempoChoiceProps<T>) {
  return (
    <Choices
      label="Tempo"
      options={tempos.map((t) => ({ value: t, label: t.label }))}
      value={tempo}
      onChange={onChange}
    />
  );
}
