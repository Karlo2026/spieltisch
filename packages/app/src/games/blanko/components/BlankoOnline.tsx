import type { RefObject } from 'react';
import { OnlineRoom } from '../../../online/OnlineRoom.tsx';
import type { Entry, SavedSeat } from '../../../online/online.ts';
import { SessionSheet } from '../../../ui/SessionSheet.tsx';
import { signed } from '../session/display.ts';
import type { Tempo } from '../session/tempo.ts';
import { useOnlineTable } from '../session/use-online-table.ts';
import { RoundEnd } from './RoundEnd.tsx';
import { RoundTable } from './RoundTable.tsx';

interface BlankoOnlineProps {
  readonly serverUrl: string;
  readonly entry: Entry;
  readonly tempo: Tempo;
  readonly onSeat: (seat: SavedSeat | null) => void;
  readonly onMenu: () => void;
  readonly onEnd: () => void;
  readonly leaveRef: RefObject<(() => void) | null>;
}

/** Blanko online: der Tisch aus der lokalen Version, gespeist vom Server. */
export function BlankoOnline({
  serverUrl,
  entry,
  tempo,
  onSeat,
  onMenu,
  onEnd,
  leaveRef,
}: BlankoOnlineProps) {
  return (
    <OnlineRoom
      gameName="Blanko"
      playClass=""
      serverUrl={serverUrl}
      entry={entry}
      onSeat={onSeat}
      onMenu={onMenu}
      onEnd={onEnd}
      leaveRef={leaveRef}
      useTable={(connection) => useOnlineTable(connection, tempo)}
      roundLabel={(online) => `Runde ${String(online.round)}`}
      renderPlay={(online, { connection, isHost, hostName, offline }) => (
        <>
          <SessionSheet
            label="Punktezettel"
            names={online.table.names}
            totals={online.totals}
            format={signed}
          />
          <RoundTable table={online.table} offline={offline} />
          {online.table.score !== null && !online.table.busy ? (
            <RoundEnd
              names={online.table.names}
              totals={online.totals}
              score={online.table.score}
              knocker={online.table.view.knocker}
              note={isHost ? '' : `Warten, bis ${hostName} die nächste Runde startet …`}
              onNext={
                isHost
                  ? () => {
                      connection.send({ type: 'next' });
                    }
                  : null
              }
              onEnd={onEnd}
            />
          ) : null}
        </>
      )}
    />
  );
}
