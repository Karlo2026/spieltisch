import type { RefObject } from 'react';
import { OnlineRoom } from '../../../online/OnlineRoom.tsx';
import type { Entry, SavedSeat } from '../../../online/online.ts';
import type { Tempo } from '../session/tempo.ts';
import { useOnlineMatch } from '../session/use-online-match.ts';
import { GameEnd } from './GameEnd.tsx';
import { KniffelTable } from './KniffelTable.tsx';

interface KniffelOnlineProps {
  readonly serverUrl: string;
  readonly entry: Entry;
  readonly tempo: Tempo;
  readonly onSeat: (seat: SavedSeat | null) => void;
  readonly onMenu: () => void;
  readonly onEnd: () => void;
  readonly leaveRef: RefObject<(() => void) | null>;
}

/** Kniffel online: derselbe Tisch wie gegen Bots, gespeist vom Server, der würfelt. */
export function KniffelOnline({
  serverUrl,
  entry,
  tempo,
  onSeat,
  onMenu,
  onEnd,
  leaveRef,
}: KniffelOnlineProps) {
  return (
    <OnlineRoom
      gameName="Kniffel"
      playClass="game"
      serverUrl={serverUrl}
      entry={entry}
      onSeat={onSeat}
      onMenu={onMenu}
      onEnd={onEnd}
      leaveRef={leaveRef}
      useTable={(connection, seat) => useOnlineMatch(connection, tempo, seat)}
      roundLabel={(match) => `Partie ${String(match.round)}`}
      renderPlay={(match, { connection, seat, isHost, hostName, offline }) => (
        <KniffelTable
          names={match.names}
          state={match.state}
          me={seat}
          selection={match.selection}
          setSelection={match.setSelection}
          rolling={match.rolling}
          held={match.state.current === seat ? match.selection.held : match.othersHeld}
          status={match.status}
          fresh={match.fresh}
          rollMs={tempo.rollMs}
          onCommit={match.commit}
          offline={offline}
          end={
            match.result !== null && match.rolling === null ? (
              <GameEnd
                names={match.names}
                totals={match.totals}
                result={match.result}
                note={isHost ? '' : `Warten, bis ${hostName} die nächste Partie startet …`}
                onNext={
                  isHost
                    ? () => {
                        connection.send({ type: 'next' });
                      }
                    : null
                }
              />
            ) : null
          }
        />
      )}
    />
  );
}
