import type { PlayerView } from '@blanko/engine';
import type { ServerMessage } from '@spieltisch/protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverGames } from './games.ts';
import { EMPTY_ROOM_MS, Hub, type BotRunner, type Client, type Session } from './hub.ts';
import { ABSENT_MS, REPLACE_AFTER_MS } from './room.ts';

const games = serverGames();
/** Die Sicht aus einer Nachricht oder einem Bot-Auftrag, als Blanko-Sicht gelesen. */
const viewOf = (message: { readonly view: unknown }): PlayerView => message.view as PlayerView;
const BOT_PAUSE_MS = 1200;

interface FakeClient extends Client {
  readonly messages: ServerMessage[];
  closed: boolean;
}

function fakeClient(): FakeClient {
  const client: FakeClient = {
    messages: [],
    closed: false,
    send(message) {
      client.messages.push(message);
    },
    close() {
      client.closed = true;
    },
  };
  return client;
}

const of = <T extends ServerMessage['type']>(
  client: FakeClient,
  type: T,
): Extract<ServerMessage, { type: T }>[] =>
  client.messages.filter((m): m is Extract<ServerMessage, { type: T }> => m.type === type);

const last = <T>(items: readonly T[]): T => {
  const item = items.at(-1);
  if (item === undefined) throw new Error('keine Nachricht');
  return item;
};

const firstLegal: BotRunner = (request) => {
  const action = request.legal[0];
  return action === undefined ? Promise.reject(new Error('kein Zug')) : Promise.resolve(action);
};

/** Ein Hub mit falscher Uhr (vi.useFakeTimers); Bots spielen den ersten erlaubten Zug. */
function testHub(runBot: BotRunner = firstLegal) {
  let tokens = 0;
  const hub = new Hub({
    games,
    runBot,
    botPauseMs: BOT_PAUSE_MS,
    now: () => Date.now(),
    randomToken: () => `00000000-0000-4000-8000-${String(++tokens).padStart(12, '0')}`,
    randomInt: (max) => tokens % max,
  });
  const open = (): { client: FakeClient; session: Session } => {
    const client = fakeClient();
    return { client, session: hub.connect(client) };
  };
  const send = (session: Session, message: object): void => {
    session.receive(JSON.stringify(message));
  };
  return {
    hub,
    open,
    send,
    advance: (ms: number): void => {
      vi.advanceTimersByTime(ms);
    },
  };
}

/** Anna erstellt einen Raum, Ben tritt bei. */
function twoPlayers() {
  const t = testHub();
  const anna = t.open();
  t.send(anna.session, { type: 'create', game: 'blanko', name: 'Anna' });
  const room = last(of(anna.client, 'joined')).room;
  const ben = t.open();
  t.send(ben.session, { type: 'join', room: room.toLowerCase(), name: 'Ben' });
  return { ...t, anna, ben, room };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Hub', () => {
  it('verbindet Ersteller und Beitretende mit demselben Raum', () => {
    const { anna, ben, room } = twoPlayers();
    expect(room).toMatch(/^[A-Z2-9]{4}$/);
    expect(last(of(ben.client, 'joined'))).toMatchObject({ room, seat: 1 });
    for (const { client } of [anna, ben]) {
      expect(last(of(client, 'lobby')).seats.map((s) => s.name)).toEqual(['Anna', 'Ben']);
    }
  });

  it('lehnt kaputte, unbekannte und verfrühte Nachrichten ab', () => {
    const t = testHub();
    const { client, session } = t.open();
    session.receive('{kein json');
    t.send(session, { type: 'cheat' });
    t.send(session, { type: 'start' });
    t.send(session, { type: 'join', room: 'ZZZZ', name: 'Anna' });
    expect(client.messages.map((m) => m.type)).toEqual(['error', 'error', 'error', 'error']);
    expect(client.closed).toBe(false);
    expect(t.hub.roomCount).toBe(0);
  });

  it('drosselt eine Verbindung, die zu viele Nachrichten schickt', () => {
    const t = testHub();
    const { client, session } = t.open();
    for (let i = 0; i < 40; i++) t.send(session, { type: 'ping' });
    expect(client.closed).toBe(false);
    t.send(session, { type: 'ping' });
    expect(client.closed).toBe(true);
    expect(last(of(client, 'error')).text).toBe('Zu viele Nachrichten.');
  });

  it('erlaubt nach Ablauf des Zeitfensters wieder Nachrichten', () => {
    const t = testHub();
    const { client, session } = t.open();
    for (let i = 0; i < 40; i++) t.send(session, { type: 'ping' });
    t.advance(10_000);
    for (let i = 0; i < 40; i++) t.send(session, { type: 'ping' });
    expect(client.closed).toBe(false);
  });

  it('schickt jedem Platz nur seine eigene Sicht', () => {
    const { anna, ben, send } = twoPlayers();
    send(anna.session, { type: 'start' });
    expect(of(anna.client, 'update').every((u) => viewOf(u).viewer === 0)).toBe(true);
    expect(of(ben.client, 'update').every((u) => viewOf(u).viewer === 1)).toBe(true);
    expect(of(anna.client, 'update').length).toBeGreaterThan(0);
  });

  it('bringt einen Zurückkehrenden per resume auf denselben Platz', () => {
    const { ben, anna, open, send, room } = twoPlayers();
    send(anna.session, { type: 'start' });
    const { token } = last(of(ben.client, 'joined'));
    ben.session.close();
    expect(last(of(anna.client, 'lobby')).seats[1]?.connected).toBe(false);

    const back = open();
    send(back.session, { type: 'resume', room, token });
    expect(last(of(back.client, 'joined'))).toMatchObject({ seat: 1, token });
    expect(viewOf(last(of(back.client, 'update'))).viewer).toBe(1);
    expect(last(of(anna.client, 'lobby')).seats[1]?.connected).toBe(true);
  });

  it('trennt das alte Fenster, wenn derselbe Platz woanders geöffnet wird', () => {
    const { ben, open, send, room } = twoPlayers();
    const { token } = last(of(ben.client, 'joined'));
    const second = open();
    send(second.session, { type: 'resume', room, token });
    expect(ben.client.closed).toBe(true);
    // Das Schließen des alten Fensters meldet den Platz nicht ab.
    ben.session.close();
    expect(last(of(second.client, 'lobby')).seats[1]?.connected).toBe(true);
  });

  it('lässt Bots erst nach der Pause ziehen', async () => {
    const runBot = vi.fn<BotRunner>(firstLegal);
    const t = testHub(runBot);
    const anna = t.open();
    t.send(anna.session, { type: 'create', game: 'blanko', name: 'Anna' });
    t.send(anna.session, { type: 'addBot' });
    t.send(anna.session, { type: 'addBot' });
    t.send(anna.session, { type: 'start' });

    // Bis der Mensch dran ist (oder die Runde endet), spielen die Bots allein.
    for (let i = 0; i < 100; i++) {
      const update = last(of(anna.client, 'update'));
      if (viewOf(update).current === 0 || viewOf(update).phase === 'roundOver') break;
      const calls = runBot.mock.calls.length;
      await vi.advanceTimersByTimeAsync(BOT_PAUSE_MS - 1);
      expect(runBot.mock.calls.length).toBe(calls);
      await vi.advanceTimersByTimeAsync(1);
    }
    const update = last(of(anna.client, 'update'));
    expect(viewOf(update).current === 0 || viewOf(update).phase === 'roundOver').toBe(true);
    expect(runBot).toHaveBeenCalled();
    for (const [request] of runBot.mock.calls) expect(viewOf(request).viewer).not.toBe(0);
  });

  it('lässt nach einer Minute einen Bot für einen abwesenden Menschen ziehen, bis er zurück ist', async () => {
    const runBot = vi.fn<BotRunner>(firstLegal);
    const t = testHub(runBot);
    const anna = t.open();
    t.send(anna.session, { type: 'create', game: 'blanko', name: 'Anna' });
    const room = last(of(anna.client, 'joined')).room;
    const ben = t.open();
    t.send(ben.session, { type: 'join', room, name: 'Ben' });
    t.send(anna.session, { type: 'start' });

    const seat = viewOf(last(of(anna.client, 'update'))).current;
    const away = seat === 0 ? anna : ben;
    const { token } = last(of(away.client, 'joined'));
    away.session.close();
    await vi.advanceTimersByTimeAsync(ABSENT_MS - 1);
    expect(runBot).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(runBot).toHaveBeenCalledTimes(1);
    expect(viewOf(runBot.mock.calls[0]?.[0] ?? { view: null }).viewer).toBe(seat);

    // Nach dem Ziehen ist er zurück und entscheidet selbst, wohin die Karte kommt.
    const back = t.open();
    t.send(back.session, { type: 'resume', room, token });
    expect(last(of(back.client, 'update')).legal.length).toBeGreaterThan(0);
    await vi.advanceTimersByTimeAsync(10 * ABSENT_MS);
    expect(runBot).toHaveBeenCalledTimes(1);
  });

  it('löscht Räume erst 30 Minuten nachdem der letzte Mensch gegangen ist', () => {
    const { hub, anna, ben, advance } = twoPlayers();
    anna.session.close();
    advance(EMPTY_ROOM_MS);
    hub.sweep();
    expect(hub.roomCount).toBe(1);

    ben.session.close();
    advance(EMPTY_ROOM_MS - 1);
    hub.sweep();
    expect(hub.roomCount).toBe(1);
    advance(1);
    hub.sweep();
    expect(hub.roomCount).toBe(0);
  });
});

describe('Hub: Verlassen und Rauswerfen', () => {
  it('beendet die Verbindung dessen, der geht, und meldet es den anderen', () => {
    const { anna, ben, send } = twoPlayers();
    send(anna.session, { type: 'start' });
    send(ben.session, { type: 'leave' });
    expect(ben.client.closed).toBe(true);
    const lobby = last(of(anna.client, 'lobby'));
    expect(lobby.seats[1]).toMatchObject({ name: 'Ben', bot: true });
    // Das Schließen danach meldet den Platz nicht noch einmal als offline.
    ben.session.close();
    expect(last(of(anna.client, 'lobby')).seats[1]?.bot).toBe(true);
  });

  it('wirft auf Wunsch des Gastgebers hinaus, mit Hinweis an den Entfernten', () => {
    const { anna, ben, send } = twoPlayers();
    send(anna.session, { type: 'start' });
    send(anna.session, { type: 'kick', seat: 1 });
    expect(last(of(ben.client, 'error')).text).toBe('Du wurdest vom Gastgeber entfernt.');
    expect(ben.client.closed).toBe(true);
    expect(last(of(anna.client, 'lobby')).seats[1]?.bot).toBe(true);
  });

  it('löscht den Raum, wenn der letzte Mensch geht', () => {
    const t = testHub();
    const anna = t.open();
    t.send(anna.session, { type: 'create', game: 'blanko', name: 'Anna' });
    t.send(anna.session, { type: 'addBot' });
    expect(t.hub.roomCount).toBe(1);
    t.send(anna.session, { type: 'leave' });
    expect(t.hub.roomCount).toBe(0);
  });

  it('ersetzt beim Aufräumen einen zu lange Abwesenden durch einen Bot', () => {
    const { hub, anna, ben, advance, send } = twoPlayers();
    send(anna.session, { type: 'start' });
    anna.session.close();
    advance(REPLACE_AFTER_MS);
    hub.sweep();
    // Anna war weg, Ben ist da: Annas Platz gehört jetzt einem Bot, Ben ist Gastgeber.
    const lobby = last(of(ben.client, 'lobby'));
    expect(lobby.seats[0]).toMatchObject({ name: 'Anna', bot: true });
    expect(lobby.host).toBe(1);
  });
});
