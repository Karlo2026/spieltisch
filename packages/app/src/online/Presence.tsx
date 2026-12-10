import { REPLACE_AFTER_MS, type LobbyMessage } from '@spieltisch/protocol';

interface PresenceProps {
  readonly lobby: LobbyMessage;
  /** Der eigene Platz. */
  readonly seat: number;
  readonly onKick: (seat: number) => void;
}

/**
 * Zeigt, wer gerade nicht verbunden ist, und was dann passiert: Ist ein Mensch am Zug, spielt nach
 * einer Minute ein Bot für ihn, nach fünf Minuten ersetzt ihn ein Bot endgültig. Der Gastgeber
 * kann das sofort tun.
 */
export function Presence({ lobby, seat, onKick }: PresenceProps) {
  const away = lobby.seats.flatMap((s, index) =>
    !s.bot && !s.connected && index !== seat ? [{ name: s.name, index }] : [],
  );
  if (away.length === 0) return null;
  const host = lobby.host === seat;
  const minutes = String(REPLACE_AFTER_MS / 60_000);
  return (
    <div className="presence" role="status">
      {away.map(({ name, index }) => (
        <p key={index}>
          <span>
            <strong>{name}</strong> ist offline. Nach {minutes} Minuten übernimmt ein Bot.
          </span>
          {host ? (
            <button
              type="button"
              className="text-button small"
              onClick={() => {
                onKick(index);
              }}
            >
              {lobby.phase === 'lobby' ? 'Entfernen' : 'Durch Bot ersetzen'}
            </button>
          ) : null}
        </p>
      ))}
    </div>
  );
}
