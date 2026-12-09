import { describe, expect, it } from 'vitest';
import { lookupRoom, type SocketLike } from './lookup.ts';

function fakeSocket() {
  const sent: string[] = [];
  let closed = false;
  const socket: SocketLike = {
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send: (data) => void sent.push(data),
    close: () => {
      closed = true;
    },
  };
  return { socket, sent, isClosed: () => closed };
}

describe('lookupRoom', () => {
  it('fragt nach dem Raum und liefert das Spiel', async () => {
    const fake = fakeSocket();
    const result = lookupRoom('ws://x', 'K7MX', new AbortController().signal, () => fake.socket);
    fake.socket.onopen?.({});
    expect(JSON.parse(fake.sent[0] ?? '')).toEqual({ type: 'info', room: 'K7MX' });
    fake.socket.onmessage?.({
      data: JSON.stringify({ type: 'roomInfo', room: 'K7MX', game: 'kniffel' }),
    });
    await expect(result).resolves.toBe('kniffel');
    expect(fake.isClosed()).toBe(true);
  });

  it('meldet den Fehler des Servers, wenn es den Raum nicht gibt', async () => {
    const fake = fakeSocket();
    const result = lookupRoom('ws://x', 'K7MX', new AbortController().signal, () => fake.socket);
    fake.socket.onmessage?.({
      data: JSON.stringify({ type: 'error', text: 'Diesen Raum gibt es nicht (mehr).' }),
    });
    await expect(result).rejects.toThrow('Diesen Raum gibt es nicht (mehr).');
  });

  it('meldet einen nicht erreichbaren Server und lässt sich abbrechen', async () => {
    const down = fakeSocket();
    const failed = lookupRoom('ws://x', 'K7MX', new AbortController().signal, () => down.socket);
    down.socket.onerror?.({});
    await expect(failed).rejects.toThrow('nicht erreichbar');
    const waiting = fakeSocket();
    const controller = new AbortController();
    const aborted = lookupRoom('ws://x', 'K7MX', controller.signal, () => waiting.socket);
    controller.abort();
    await expect(aborted).rejects.toMatchObject({ name: 'AbortError' });
    expect(waiting.isClosed()).toBe(true);
  });
});
