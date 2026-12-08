import { useEffect, useRef, useState } from 'react';

/** Positionen der Augen im 3×3-Raster je Augenzahl. */
const PIPS: Readonly<Record<number, readonly number[]>> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
const FACE_STEP_MS = 80;

interface DieProps {
  /** `null`: noch nicht gewürfelt. */
  readonly value: number | null;
  readonly held: boolean;
  readonly rolling: boolean;
  readonly rollMs: number;
  readonly disabled: boolean;
  readonly onTap: () => void;
}

export function Die({ value, held, rolling, rollMs, disabled, onTap }: DieProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [flicker, setFlicker] = useState<number | null>(null);

  useEffect(() => {
    if (!rolling || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Nur Schau: Die gezeigten Augen wechseln, das Ergebnis steht schon fest.
    const timer = setInterval(() => {
      setFlicker(1 + Math.floor(Math.random() * 6));
    }, FACE_STEP_MS);
    const animation = ref.current?.animate(
      [
        { transform: 'translateY(0) rotate(0deg)' },
        { transform: 'translateY(-14px) rotate(140deg)' },
        { transform: 'translateY(3px) rotate(300deg)' },
        { transform: 'translateY(0) rotate(360deg)' },
      ],
      { duration: rollMs, easing: 'ease-out' },
    );
    return () => {
      clearInterval(timer);
      animation?.cancel();
      setFlicker(null);
    };
  }, [rolling, rollMs]);

  const shown = flicker ?? value;
  return (
    <button
      ref={ref}
      type="button"
      className={`die${held ? ' held' : ''}${value === null ? ' blank' : ''}`}
      aria-label={value === null ? 'Würfel' : `Würfel ${String(value)}${held ? ', gehalten' : ''}`}
      aria-pressed={held}
      disabled={disabled}
      onClick={onTap}
    >
      <svg viewBox="0 0 30 30" aria-hidden="true">
        {(PIPS[shown ?? 0] ?? []).map((pip) => (
          <circle key={pip} cx={7 + 8 * (pip % 3)} cy={7 + 8 * Math.floor(pip / 3)} r="2.7" />
        ))}
      </svg>
    </button>
  );
}
