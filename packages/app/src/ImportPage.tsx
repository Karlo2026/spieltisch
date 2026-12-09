import { importData } from '@spieltisch/core';
import { useState } from 'react';
import { GAMES } from './games.ts';
import { Page } from './ui/Page.tsx';

interface ImportPageProps {
  readonly onBack: () => void;
  /** Es wurden Daten übernommen; die Spieleauswahl liest den Speicher neu. */
  readonly onImported: () => void;
}

/** Daten aus der alten App übernehmen: Code einfügen. */
export function ImportPage({ onBack, onImported }: ImportPageProps) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<{ readonly ok: boolean; readonly text: string } | null>(
    null,
  );
  const run = (): void => {
    const result = importData(
      code,
      localStorage,
      GAMES.map((game) => game.id),
    );
    if (result.ok) {
      setMessage({
        ok: true,
        text: `${String(result.count)} ${result.count === 1 ? 'Eintrag' : 'Einträge'} übernommen.`,
      });
      setCode('');
      onImported();
    } else {
      setMessage({ ok: false, text: result.reason });
    }
  };
  return (
    <Page title="Daten importieren" onBack={onBack}>
      <p className="import-help">
        In der alten App im Menü „Daten exportieren“ wählen, den Code kopieren und hier einfügen.
        Statistik, Stärke und Tempo kommen mit.
      </p>
      <textarea
        className="import-field"
        aria-label="Code aus der alten App"
        value={code}
        rows={5}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(event) => {
          setCode(event.target.value);
          setMessage(null);
        }}
      />
      <button
        type="button"
        className="main-button primary"
        disabled={code.trim() === ''}
        onClick={run}
      >
        Importieren
      </button>
      {message === null ? null : (
        <p role="status" className={message.ok ? 'import-ok' : 'error'}>
          {message.text}
        </p>
      )}
    </Page>
  );
}
