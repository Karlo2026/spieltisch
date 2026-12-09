import { parseServerMessage } from '@spieltisch/protocol';

/** Das, was `lookupRoom` von einem WebSocket braucht; der Browser-`WebSocket` erfüllt es. */
export interface SocketLike {
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onclose: ((event: unknown) => void) | null;
  send(data: string): void;
  close(): void;
}

/**
 * Fragt den Server, welches Spiel in einem Raum läuft (für Einladungslinks). Wirft mit dem Text
 * des Servers, wenn es den Raum nicht gibt. `signal` bricht ab.
 */
export function lookupRoom(
  url: string,
  room: string,
  signal: AbortSignal,
  open: (url: string) => SocketLike = (target) => new WebSocket(target) as unknown as SocketLike,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = open(url);
    const done = (finish: () => void): void => {
      signal.removeEventListener('abort', onAbort);
      socket.onclose = null;
      socket.close();
      finish();
    };
    const onAbort = (): void => {
      done(() => {
        reject(new DOMException('Abgebrochen', 'AbortError'));
      });
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort);
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'info', room }));
    };
    socket.onmessage = ({ data }) => {
      if (typeof data !== 'string') return;
      try {
        const message = parseServerMessage(JSON.parse(data));
        if (message.type === 'roomInfo') {
          done(() => {
            resolve(message.game);
          });
        } else if (message.type === 'error') {
          done(() => {
            reject(new Error(message.text));
          });
        }
      } catch {
        // Unlesbares ignorieren; die Antwort kommt noch oder die Leitung bricht ab.
      }
    };
    const failed = (): void => {
      done(() => {
        reject(new Error('Der Server ist nicht erreichbar.'));
      });
    };
    socket.onerror = failed;
    socket.onclose = failed;
  });
}
