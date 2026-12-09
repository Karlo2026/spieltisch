import { CATEGORIES } from '@kniffel/engine';
import { CATEGORY_LABELS, type EntrantSummary, type RunResult } from '@kniffel/bots';
import { useState } from 'react';
import { BarChart } from './BarChart.tsx';
import { Choices } from '../../../ui/Choices.tsx';

interface SimResultProps {
  readonly result: RunResult;
  /** Anzeigenamen je Teilnehmer-ID. */
  readonly labels: ReadonlyMap<string, string>;
}

const one = (value: number): string => value.toFixed(1).replace('.', ',');
const percent = (value: number): string => `${one(value * 100)} %`;

function Row({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td>{value}</td>
    </tr>
  );
}

function Details({ entrant }: { readonly entrant: EntrantSummary }) {
  const { score } = entrant;
  return (
    <>
      <table className="figures">
        <tbody>
          <Row label="Partien" value={String(entrant.games)} />
          <Row
            label="Ø Endsumme"
            value={`${one(score.mean)} ± ${score.standardError.toFixed(2).replace('.', ',')}`}
          />
          <Row label="Median" value={String(score.median)} />
          <Row label="Streuung" value={one(score.deviation)} />
          <Row label="Kleinste / größte" value={`${String(score.min)} / ${String(score.max)}`} />
          <Row label="Bonus" value={percent(entrant.bonusRate)} />
          <Row label="Kniffel" value={percent(entrant.kniffelRate)} />
          <Row label="Siegquote" value={percent(entrant.winRate)} />
          <Row
            label="Ø Platzierungspunkte"
            value={entrant.placement.toFixed(2).replace('.', ',')}
          />
        </tbody>
      </table>
      <h3>Verteilung der Endsumme</h3>
      <BarChart bins={score.distribution} />
      <h3>Ø je Feld</h3>
      <table className="figures">
        <thead>
          <tr>
            <th />
            <th>Punkte</th>
            <th>gestrichen</th>
          </tr>
        </thead>
        <tbody>
          {CATEGORIES.map((category, i) => (
            <tr key={category}>
              <th scope="row">{CATEGORY_LABELS[category]}</th>
              <td>{one(entrant.fields[i]?.mean ?? 0)}</td>
              <td>{percent(entrant.fields[i]?.strikeRate ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Ø Punkte je Runde</h3>
      <table className="figures">
        <tbody>
          {entrant.rounds.map((points, i) => (
            <Row key={i} label={`Runde ${String(i + 1)}`} value={one(points)} />
          ))}
        </tbody>
      </table>
      <h3>Welches Feld in welcher Runde (%)</h3>
      <div className="matrix">
        <table>
          <thead>
            <tr>
              <th />
              {entrant.rounds.map((_, i) => (
                <th key={i}>{i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((category, field) => (
              <tr key={category}>
                <th scope="row">{CATEGORY_LABELS[category]}</th>
                {entrant.fieldByRound.map((shares, round) => (
                  <td key={round}>{Math.round((shares[field] ?? 0) * 100)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Ergebnis einer Simulation auf Karopapier, mit denselben Kennzahlen wie im Labor. */
export function SimResult({ result, labels }: SimResultProps) {
  const [shown, setShown] = useState(0);
  const entrant = result.entrants[Math.min(shown, result.entrants.length - 1)];
  const name = (e: EntrantSummary): string => labels.get(e.id) ?? e.id;
  return (
    <div className="paper">
      <p className="paper-title">{String(result.games)} Partien</p>
      {result.entrants.length > 1 ? (
        <Choices
          label="Teilnehmer"
          options={result.entrants.map((e, i) => ({ value: i, label: name(e) }))}
          value={shown}
          onChange={setShown}
        />
      ) : null}
      {entrant === undefined ? null : <Details entrant={entrant} />}
    </div>
  );
}
