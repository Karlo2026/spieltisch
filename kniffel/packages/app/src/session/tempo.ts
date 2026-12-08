/** Wie schnell die Bots ziehen und die Würfel rollen; einstellbar im Menü und auf der Startseite. */
export interface Tempo {
  readonly id: 'ruhig' | 'normal' | 'schnell';
  readonly label: string;
  /** Sichtbare Pause vor jedem Bot-Schritt. */
  readonly botPauseMs: number;
  readonly rollMs: number;
}

const NORMAL: Tempo = { id: 'normal', label: 'Normal', botPauseMs: 900, rollMs: 550 };

export const TEMPOS: readonly Tempo[] = [
  { id: 'ruhig', label: 'Ruhig', botPauseMs: 1400, rollMs: 750 },
  NORMAL,
  { id: 'schnell', label: 'Schnell', botPauseMs: 400, rollMs: 300 },
];

export function tempoById(id: unknown): Tempo {
  return TEMPOS.find((t) => t.id === id) ?? NORMAL;
}
