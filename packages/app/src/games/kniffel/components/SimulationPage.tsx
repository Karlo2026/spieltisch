import type { Level } from '@kniffel/bots';
import type { EntrantSummary } from '@kniffel/bots';
import { useEffect, useRef, useState } from 'react';
import { exportFile, shareFile, type ExportFormat } from '../session/sim-export.ts';
import {
  BUILTIN_CHOICES,
  GAME_COUNTS,
  parseSeed,
  runSimulation,
  type SimRecord,
  type SimSettings,
} from '../session/sim-run.ts';
import type { Stats } from '../session/stats.ts';
import { Choices } from '../../../ui/Choices.tsx';
import { MyGames } from './MyGames.tsx';
import { SimResult } from './SimResult.tsx';

interface SimulationPageProps {
  readonly levels: readonly Level[];
  readonly table: ArrayBuffer;
  readonly stats: Stats;
  readonly records: readonly SimRecord[];
  readonly onRecord: (record: SimRecord) => void;
  readonly onBack: () => void;
}

const SEAT_COUNTS = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }));
const GAMES = GAME_COUNTS.map((n) => ({
  value: n,
  label: n.toLocaleString('de-DE'),
}));
const drawSeed = (): number => 1 + Math.floor(Math.random() * (2 ** 31 - 1));

export function SimulationPage({
  levels,
  table,
  stats,
  records,
  onRecord,
  onBack,
}: SimulationPageProps) {
  const choices = [
    ...levels.map((l) => ({ id: l.profile.id, label: l.label })),
    ...BUILTIN_CHOICES.map((id) => ({ id, label: id === 'zufall' ? 'Zufall' : 'Gierig' })),
  ];
  const labels = new Map(choices.map((c) => [c.id, c.label]));
  const [seats, setSeats] = useState<readonly string[]>(
    records[0]?.settings.seats ?? [levels[1]?.profile.id ?? 'gierig'],
  );
  const [games, setGames] = useState<number>(records[0]?.settings.games ?? 1000);
  const [seedText, setSeedText] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [shown, setShown] = useState(0);
  const [optimal, setOptimal] = useState<EntrantSummary | null>(null);
  const abort = useRef<AbortController | null>(null);

  // Verlässt man die Seite, endet auch die Rechnung.
  useEffect(
    () => () => {
      abort.current?.abort();
    },
    [],
  );

  const start = (settings: SimSettings, then: (record: SimRecord) => void): void => {
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    setError('');
    runSimulation(
      settings,
      levels,
      table,
      (done, total) => {
        setProgress(done / total);
      },
      controller.signal,
    ).then(
      (result) => {
        setProgress(null);
        then({ settings, result });
      },
      (e: unknown) => {
        setProgress(null);
        if (!(e instanceof DOMException && e.name === 'AbortError')) {
          setError(e instanceof Error ? e.message : String(e));
        }
      },
    );
  };

  const simulate = (): void => {
    const seed = parseSeed(seedText, drawSeed);
    if (seed === null) {
      setError('Der Seed muss eine ganze Zahl von 1 bis 2147483647 sein.');
      return;
    }
    setSeedText(String(seed));
    start({ seats, games, seed }, (record) => {
      setShown(0);
      onRecord(record);
    });
  };

  // Der OptimalBot als Maßstab für „Meine Partien“: gleiche Rechnung, fester Seed.
  const compare = (): void => {
    const optimalId = levels.at(-1)?.profile.id ?? 'gierig';
    start({ seats: [optimalId], games: 10_000, seed: 1 }, ({ result }) => {
      setOptimal(result.entrants[0] ?? null);
    });
  };

  const record = records[Math.min(shown, records.length - 1)];
  const running = progress !== null;
  const setSeat = (index: number, id: string): void => {
    setSeats(seats.map((s, i) => (i === index ? id : s)));
  };
  const resize = (count: number): void => {
    const fill = seats.at(-1) ?? choices[0]?.id ?? 'gierig';
    setSeats(Array.from({ length: count }, (_, i) => seats[i] ?? fill));
  };

  return (
    <div className="overlay page simulation">
      <h2>Simulation</h2>
      <p className="muted">
        Computerspieler spielen Partien gegeneinander. Rechnet auf diesem Gerät, mit denselben
        Zahlen wie das Labor.
      </p>
      <h2>Plätze</h2>
      <Choices
        label="Zahl der Plätze"
        options={SEAT_COUNTS}
        value={seats.length}
        onChange={resize}
      />
      {seats.map((seat, i) => (
        <label key={i} className="seat-choice">
          <span>Platz {i + 1}</span>
          <select
            value={seat}
            disabled={running}
            onChange={(e) => {
              setSeat(i, e.target.value);
            }}
          >
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      <h2>Partien</h2>
      <Choices label="Zahl der Partien" options={GAMES} value={games} onChange={setGames} />
      <h2>Seed</h2>
      <input
        className="field"
        inputMode="numeric"
        placeholder="leer = zufällig"
        aria-label="Seed"
        value={seedText}
        disabled={running}
        onChange={(e) => {
          setSeedText(e.target.value);
        }}
      />
      {error === '' ? null : <p className="error">{error}</p>}
      {running ? (
        <>
          <div
            className="progress"
            role="progressbar"
            aria-valuenow={Math.round(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${String(Math.round(progress * 100))}%` }} />
          </div>
          <button
            type="button"
            className="main-button"
            onClick={() => {
              abort.current?.abort();
            }}
          >
            Abbrechen
          </button>
        </>
      ) : (
        <button type="button" className="main-button primary" onClick={simulate}>
          Simulieren
        </button>
      )}

      {record === undefined ? null : (
        <>
          <h2>Ergebnis</h2>
          <p className="muted">
            {record.settings.seats.map((id) => labels.get(id) ?? id).join(', ')} · Seed{' '}
            {record.settings.seed}
          </p>
          {records.length > 1 ? (
            <Choices
              label="Letzte Ergebnisse"
              options={records.map((r, i) => ({
                value: i,
                label: `${String(i + 1)}: ${String(r.settings.seed)}`,
              }))}
              value={shown}
              onChange={setShown}
            />
          ) : null}
          <SimResult result={record.result} labels={labels} />
          <div className="button-row">
            {(['csv', 'json'] as const satisfies readonly ExportFormat[]).map((format) => (
              <button
                key={format}
                type="button"
                className="text-button"
                onClick={() => {
                  void shareFile(exportFile(record, format));
                }}
              >
                {format.toUpperCase()} teilen
              </button>
            ))}
          </div>
        </>
      )}

      <h2>Meine Partien</h2>
      {stats.games === 0 ? (
        <p className="muted">
          Spiel eine Partie zu Ende, dann siehst du hier, wo du Punkte liegen lässt.
        </p>
      ) : optimal === null ? (
        <button type="button" className="main-button" disabled={running} onClick={compare}>
          Mit Optimal vergleichen
        </button>
      ) : (
        <MyGames stats={stats} optimal={optimal} />
      )}
      <button type="button" className="main-button" onClick={onBack}>
        Zurück
      </button>
    </div>
  );
}
