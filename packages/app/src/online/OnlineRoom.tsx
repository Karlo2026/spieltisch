import type { LobbyMessage } from '@spieltisch/protocol';
import { useEffect, useRef, useState, type RefObject, type ReactNode } from 'react';
import { Connection, type LinkState } from './connection.ts';
import { Lobby } from './Lobby.tsx';
import type { Entry, SavedSeat } from './online.ts';
import { Presence } from './Presence.tsx';

/** Was das Spiel zeigt, wenn gespielt wird. */
interface PlayContext {
  readonly connection: Connection;
  readonly lobby: LobbyMessage;
  readonly seat: number;
  readonly isHost: boolean;
  readonly hostName: string;
  /** Plätze von Menschen, die gerade nicht verbunden sind. */
  readonly offline: ReadonlySet<number>;
  readonly onEnd: () => void;
}

interface OnlineRoomProps<Table> {
  readonly gameName: string;
  /** Klasse des Bildschirms, solange gespielt wird (je Spiel anders gestaltet). */
  readonly playClass: string;
  readonly serverUrl: string;
  readonly entry: Entry;
  /** Merkt sich den Platz für die Rückkehr; null, wenn es ihn nicht mehr gibt. */
  readonly onSeat: (seat: SavedSeat | null) => void;
  readonly onMenu: () => void;
  readonly onEnd: () => void;
  /**
   * Das Menü außerhalb dieser Komponente kann hierüber den Raum endgültig verlassen: Der Platz wird
   * frei (Lobby) oder von einem Bot übernommen (Spiel), danach geht es zurück.
   */
  readonly leaveRef: RefObject<(() => void) | null>;
  /** Das Spiel macht aus den Nachrichten des Servers seinen Tisch; null, solange nichts läuft. */
  readonly useTable: (connection: Connection, seat: number) => Table | null;
  /** „Runde 3“ oder „Partie 3“. */
  readonly roundLabel: (table: Table) => string;
  readonly renderPlay: (table: Table, context: PlayContext) => ReactNode;
}

interface Joined {
  readonly room: string;
  readonly seat: number;
}

/** So lange bleibt eine Fehlermeldung des Servers während des Spiels stehen. */
const ERROR_MS = 4000;

/**
 * Online-Sitzung für jedes Spiel: Verbindung, Lobby und Kopfzeile. Statistik und Spielerwertung
 * gelten hier nicht. Den Tisch zeichnet das Spiel (`useTable`, `renderPlay`).
 */
export function OnlineRoom<Table>({
  gameName,
  playClass,
  serverUrl,
  entry,
  onSeat,
  onMenu,
  onEnd,
  leaveRef,
  useTable,
  roundLabel,
  renderPlay,
}: OnlineRoomProps<Table>) {
  const [connection] = useState(() => new Connection(serverUrl, entry));
  const [link, setLink] = useState<LinkState>('connecting');
  const [joined, setJoined] = useState<Joined | null>(null);
  const [lobby, setLobby] = useState<LobbyMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Endgültiger Fehler: Raum weg, Name vergeben, Platz in anderem Fenster geöffnet … */
  const [fatal, setFatal] = useState<string | null>(null);
  const table = useTable(connection, joined?.seat ?? 0);
  const onSeatRef = useRef(onSeat);
  onSeatRef.current = onSeat;

  useEffect(() => {
    // Nach jedem Verbindungsaufbau meldet sich die Leitung an; ein Fehler darauf ist endgültig.
    let entering = true;
    let resuming = entry.type === 'resume';
    let lastError: string | null = null;
    const fail = (text: string): void => {
      connection.stop();
      if (resuming) onSeatRef.current(null);
      setFatal(text);
    };
    const unsubscribe = connection.subscribe((message) => {
      if (message.type === 'joined') {
        const seat: SavedSeat = { type: 'resume', room: message.room, token: message.token };
        connection.rejoinWith(seat);
        onSeatRef.current(seat);
        entering = false;
        resuming = true;
        setJoined({ room: message.room, seat: message.seat });
      } else if (message.type === 'lobby') {
        setLobby(message);
      } else if (message.type === 'error') {
        lastError = message.text;
        if (entering) fail(message.text);
        else setError(message.text);
      }
    });
    const unwatch = connection.onState((state) => {
      if (state === 'open') entering = true;
      if (state === 'closed') fail(lastError ?? 'Die Verbindung wurde beendet.');
      setLink(state);
    });
    connection.start();
    return () => {
      unsubscribe();
      unwatch();
      connection.stop();
    };
  }, [connection]);

  useEffect(() => {
    leaveRef.current = () => {
      connection.send({ type: 'leave' });
      onSeatRef.current(null);
      onEnd();
    };
    return () => {
      leaveRef.current = null;
    };
  });

  useEffect(() => {
    if (error === null) return;
    const timer = setTimeout(() => {
      setError(null);
    }, ERROR_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [error]);

  if (fatal !== null) {
    return (
      <div className="screen start">
        <p className="title">{gameName} online</p>
        <p className="error">{fatal}</p>
        <div className="main-button-area go">
          <button type="button" className="main-button" onClick={onEnd}>
            Zurück
          </button>
        </div>
      </div>
    );
  }

  if (joined === null || lobby === null) {
    return (
      <div className="screen start">
        <p className="title">{gameName} online</p>
        <p className="subtitle">{link === 'waking' ? 'Server wird geweckt …' : 'Verbinde …'}</p>
        {link === 'waking' ? (
          <p className="hint-text centered">
            Der Server schläft nach einer Viertelstunde ohne Spiel. Aufwachen dauert bis zu einer
            Minute.
          </p>
        ) : null}
        <div className="button-row go">
          <button type="button" className="text-button" onClick={onEnd}>
            Abbrechen
          </button>
        </div>
      </div>
    );
  }

  const isHost = lobby.host === joined.seat;
  const hostName = lobby.seats[lobby.host]?.name ?? '?';
  const note = link === 'lost' ? 'Verbindung unterbrochen, verbinde neu …' : (error ?? '');
  const playing = lobby.phase !== 'lobby' && table !== null;
  const offline = new Set(
    lobby.seats.flatMap((seat, index) => (seat.bot || seat.connected ? [] : [index])),
  );
  return (
    <div className={`screen ${playing ? playClass : 'start'}`}>
      <header className="header">
        <h1>
          {gameName}{' '}
          <span className="round">· {playing ? roundLabel(table) : `Raum ${joined.room}`}</span>
        </h1>
        <button type="button" className="text-button" onClick={onMenu}>
          Menü
        </button>
      </header>
      {note === '' ? null : <p className="link-note">{note}</p>}
      <Presence
        lobby={lobby}
        seat={joined.seat}
        onKick={(target) => {
          connection.send({ type: 'kick', seat: target });
        }}
      />
      {playing ? (
        renderPlay(table, {
          connection,
          lobby,
          seat: joined.seat,
          isHost,
          hostName,
          offline,
          onEnd,
        })
      ) : (
        <Lobby
          gameName={gameName}
          room={joined.room}
          seat={joined.seat}
          lobby={lobby}
          onSend={(message) => {
            connection.send(message);
          }}
          onLeave={() => {
            leaveRef.current?.();
          }}
        />
      )}
    </div>
  );
}
