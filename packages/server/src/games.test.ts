import { createRng } from '@spieltisch/core';
import { testGame } from '@spieltisch/core/test-game';
import type { ServerMessage } from '@spieltisch/protocol';
import { afterAll, describe, expect, it } from 'vitest';
import { createBotPool } from './bot-pool.ts';
import { driverFor } from './driver.ts';
import { serverGames } from './games.ts';
import { Hub, type Client } from './hub.ts';
import { createRoom, handle, joinRoom, automaticMove, applyAutomatic, type Room } from './room.ts';

const TOKENS = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
const games = serverGames();
const kniffel = games.find((g) => g.id === 'kniffel');
if (kniffel === undefined) throw new Error('Kniffel fehlt');

const entered = (result: ReturnType<typeof joinRoom>): Room => {
  if ('error' in result) throw new Error(result.error);
  return result.room;
};

describe('Kniffel am Tisch', () => {
  /** Anna, Ben und ein Bot; gestartet. */
  const started = (seed = 1) => {
    const rng = createRng(seed);
    let room = createRoom(kniffel, 'ABCD', 'Anna', TOKENS[0] ?? '').room;
    room = entered(joinRoom(room, 'Ben', TOKENS[1] ?? ''));
    room = handle(room, 0, { type: 'addBot' }, rng).room;
    return { ...handle(room, 0, { type: 'start' }, rng), rng };
  };

  /** Ein gestarteter Raum, in dem ein Mensch anfängt. */
  const humanFirst = () => {
    for (let seed = 1; seed < 50; seed++) {
      const result = started(seed);
      if (result.room.seats[kniffel.current(result.room.state)]?.kind === 'human') return result;
    }
    throw new Error('Nie fängt ein Mensch an');
  };

  it('würfelt nur der Server: Die Absicht enthält keine Würfel, fremde Würfel werden abgelehnt', () => {
    const { room, rng } = humanFirst();
    const seat = kniffel.current(room.state);
    const cheat = handle(
      room,
      seat,
      {
        type: 'action',
        action: { type: 'roll', held: [false, false, false, false, false], dice: [6, 6, 6, 6, 6] },
      },
      rng,
    );
    expect(cheat.room).toBe(room);
    expect(cheat.outbox[0]?.message).toEqual({
      type: 'error',
      text: 'Dieser Zug ist nicht erlaubt.',
    });
    const roll = handle(
      room,
      seat,
      { type: 'action', action: { type: 'roll', held: [false, false, false, false, false] } },
      rng,
    );
    const update = roll.outbox.find((e) => e.seat === 1 - seat && e.message.type === 'update');
    expect(update?.message).toMatchObject({ type: 'update' });
    const events = (update?.message.type === 'update' ? update.message.events : []) as {
      type: string;
      dice?: number[];
    }[];
    expect(events.map((e) => e.type)).toContain('rolled');
    expect(events.find((e) => e.type === 'rolled')?.dice).toHaveLength(5);
  });

  it('spielt eine ganze Partie bis zur Wertung und startet auf Wunsch die nächste', () => {
    const { rng, ...begun } = started(3);
    let { room } = begun;
    for (let i = 0; i < 400 && room.phase === 'playing'; i++) {
      const auto = automaticMove(room, 0);
      const seat = kniffel.current(room.state);
      if (auto !== null) {
        room = applyAutomatic(room, auto.seat, auto.legal[0], rng, 0).room;
      } else {
        const legal = kniffel.legal(room.state);
        // Eintragen, sobald es geht, sonst würfeln.
        const score = legal.find((a) => (a as { type: string }).type === 'score') ?? legal[0];
        room = handle(room, seat, { type: 'action', action: score }, rng).room;
      }
    }
    expect(room.phase).toBe('scored');
    expect(room.board?.round).toBe(2);
    expect(room.board?.totals.reduce((a, b) => a + b, 0)).toBeCloseTo(0);
    const next = handle(room, 0, { type: 'next' }, rng);
    expect(next.room.phase).toBe('playing');
  });

  it('leitet die Halte-Vorschau des Spielers am Zug an die anderen weiter, sonst nicht', () => {
    const { room, rng } = humanFirst();
    const seat = kniffel.current(room.state);
    const other = 1 - seat;
    const sent = handle(
      room,
      seat,
      { type: 'preview', data: [true, false, true, false, false] },
      rng,
    );
    expect(sent.outbox).toEqual([
      { seat: other, message: { type: 'preview', seat, data: [true, false, true, false, false] } },
    ]);
    expect(handle(room, seat, { type: 'preview', data: [true] }, rng).outbox).toEqual([]);
    expect(
      handle(room, other, { type: 'preview', data: [true, false, true, false, false] }, rng).outbox,
    ).toEqual([]);
  });
});

/** Das Testspiel aus `core` läuft ohne Sonderfälle durch Hub und Raum. */
describe('Testspiel', () => {
  const driver = driverFor(testGame, {
    levels: [{ id: 'mittel', label: 'Mittel', profile: { id: 'mittel', greed: 0.5 } }],
    defaultLevel: 'mittel',
    resources: () => null,
  });

  it('wird über einen Hub gespielt: Raum, Bot, Zug, Wertung, nächste Runde', async () => {
    const sent: ServerMessage[] = [];
    const client: Client = { send: (m) => void sent.push(m), close: () => undefined };
    const hub = new Hub({
      games: [driver],
      runBot: (job) => Promise.resolve(driver.decide({ ...job, id: 0 })),
      botPauseMs: 0,
      now: () => Date.now(),
      randomToken: () => TOKENS[0] ?? '',
      randomInt: (max) => max - 1,
    });
    const session = hub.connect(client);
    const send = (message: object): void => {
      session.receive(JSON.stringify(message));
    };
    send({ type: 'create', game: 'testspiel', name: 'Anna' });
    send({ type: 'addBot' });
    send({ type: 'start' });
    for (let i = 0; i < 100; i++) {
      const update = [...sent].reverse().find((m) => m.type === 'update');
      if (update?.type === 'update' && update.legal.length > 0) {
        send({ type: 'action', action: update.legal[0] });
      }
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (sent.some((m) => m.type === 'scored')) break;
    }
    expect(sent.some((m) => m.type === 'scored')).toBe(true);
    send({ type: 'next' });
    expect(sent.filter((m) => m.type === 'update').length).toBeGreaterThan(2);
    expect(sent.some((m) => m.type === 'error')).toBe(false);
  });
});

describe('Hub und Spiele', () => {
  const hubOf = () =>
    new Hub({
      games,
      runBot: () => Promise.reject(new Error('kein Bot nötig')),
      botPauseMs: 0,
      now: () => Date.now(),
      randomToken: () => TOKENS[0] ?? '',
      randomInt: (max) => max - 1,
    });
  const open = (hub: Hub) => {
    const messages: ServerMessage[] = [];
    const session = hub.connect({ send: (m) => void messages.push(m), close: () => undefined });
    return {
      messages,
      send: (m: object) => {
        session.receive(JSON.stringify(m));
      },
    };
  };

  it('nennt zu einem Raum das Spiel und lehnt unbekannte Spiele und Räume ab', () => {
    const hub = hubOf();
    const anna = open(hub);
    anna.send({ type: 'create', game: 'kniffel', name: 'Anna' });
    const joined = anna.messages.find((m) => m.type === 'joined');
    expect(joined).toMatchObject({ game: 'kniffel' });
    const room = joined?.type === 'joined' ? joined.room : '';
    const ben = open(hub);
    ben.send({ type: 'info', room });
    expect(ben.messages).toEqual([{ type: 'roomInfo', room, game: 'kniffel' }]);
    ben.send({ type: 'info', room: 'ZZZZ' });
    expect(ben.messages.at(-1)?.type).toBe('error');
    ben.send({ type: 'create', game: 'schach', name: 'Ben' });
    expect(ben.messages.at(-1)).toEqual({ type: 'error', text: 'Dieses Spiel gibt es nicht.' });
  });

  it('begrenzt die Plätze nach dem Spiel', () => {
    const hub = hubOf();
    const anna = open(hub);
    anna.send({ type: 'create', game: 'kniffel', name: 'Anna' });
    for (let i = 0; i < 5; i++) anna.send({ type: 'addBot' });
    anna.send({ type: 'addBot' });
    expect(anna.messages.at(-1)).toEqual({ type: 'error', text: 'Der Tisch ist voll.' });
  });
});

describe('Bot-Worker', () => {
  const pool = createBotPool(1);
  afterAll(async () => {
    await pool.close();
  });

  it('rechnen Züge beider Spiele; Kniffels Tabelle lädt der Worker selbst', async () => {
    const rng = createRng(5);
    for (const driver of games) {
      const state = driver.start(2, 0, rng);
      const legal = driver.legal(state);
      const view = driver.viewOf(state, driver.current(state));
      const action = await pool.run({
        game: driver.id,
        level: 'mittel',
        view,
        legal,
        seed: 7,
      });
      expect(driver.isLegal(state, action)).toBe(true);
    }
  });
});
