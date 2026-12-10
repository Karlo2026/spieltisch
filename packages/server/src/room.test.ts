import { createRng, type Rng } from '@spieltisch/core';
import { getPlayerView, legalActions, type Action, type GameState } from '@blanko/engine';
import type { ClientMessage, ServerMessage } from '@spieltisch/protocol';
import { describe, expect, it } from 'vitest';
import { serverGames } from './games.ts';
import {
  ABSENT_MS,
  applyAutomatic,
  automaticFrom,
  automaticMove,
  createRoom,
  disconnect,
  handle,
  hasHumans,
  joinRoom,
  replaceAbsent,
  REPLACE_AFTER_MS,
  resumeRoom,
  type Envelope,
  type Room,
  type RoomResult,
} from './room.ts';

const [driver] = serverGames();
if (driver?.id !== 'blanko') throw new Error('Der erste Treiber ist Blanko');
const create = (name: string, token: string) => createRoom(driver, 'ABCD', name, token);
/** Der Zustand des Raums als Blanko-Runde. */
const gameOf = (room: Room): GameState | null => room.state as GameState | null;
const actionsOf = (legal: readonly unknown[]): readonly Action[] => legal as readonly Action[];
const TOKENS = ['00000000-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111'];

function entered(result: ReturnType<typeof joinRoom>): RoomResult & { seat: number } {
  if ('error' in result) throw new Error(result.error);
  return result;
}

/** Raum mit Anna (Gastgeberin), Ben und einem Bot, gestartet. */
function startedRoom(seed = 1): { room: Room; outbox: readonly Envelope[] } {
  const rng = createRng(seed);
  let room = create('Anna', TOKENS[0] ?? '').room;
  room = entered(joinRoom(room, 'Ben', TOKENS[1] ?? '')).room;
  room = handle(room, 0, { type: 'addBot' }, rng).room;
  return handle(room, 0, { type: 'start' }, rng);
}

const messagesFor = (
  outbox: readonly Envelope[],
  seat: number,
  type: ServerMessage['type'],
): ServerMessage[] =>
  outbox.filter((e) => e.seat === seat && e.message.type === type).map((e) => e.message);

const errorsFor = (result: RoomResult, seat: number): ServerMessage[] =>
  messagesFor(result.outbox, seat, 'error');

/** Karten-IDs, die Platz `seat` gerade nicht kennen darf: verdeckte Handkarten und fremde gezogene Karten. */
function secretCards(state: GameState, seat: number): Set<number> {
  const view = getPlayerView(state, seat);
  const secret = new Set<number>();
  state.hands.forEach((hand, player) => {
    hand.forEach((card, slot) => {
      if (card !== null && view.hands[player]?.[slot]?.kind === 'hidden') secret.add(card);
    });
  });
  if (state.phase.kind === 'drawn' && state.current !== seat) secret.add(state.phase.card);
  return secret;
}

/** Alle Karten-IDs, die irgendwo in einer serialisierten Nachricht stecken. */
function serializedCardIds(message: ServerMessage): number[] {
  const ids: number[] = [];
  JSON.parse(JSON.stringify(message), (_key: string, value: unknown) => {
    if (
      typeof value === 'object' &&
      value !== null &&
      'rank' in value &&
      'suit' in value &&
      'id' in value
    ) {
      ids.push((value as { id: number }).id);
    }
    return value;
  });
  return ids;
}

describe('Beitritt', () => {
  it('macht den Ersteller zum Gastgeber auf Platz 0', () => {
    const { room, outbox } = create('Anna', TOKENS[0] ?? '');
    expect(room.host).toBe(0);
    expect(messagesFor(outbox, 0, 'joined')).toEqual([
      { type: 'joined', room: 'ABCD', game: 'blanko', seat: 0, token: TOKENS[0] },
    ]);
    expect(messagesFor(outbox, 0, 'lobby')).toHaveLength(1);
  });

  it('verlangt eindeutige Namen und höchstens sechs Plätze', () => {
    const rng = createRng(1);
    let room = create('Anna', TOKENS[0] ?? '').room;
    expect(joinRoom(room, 'anna', TOKENS[1] ?? '')).toEqual({
      error: 'Der Name „anna“ ist schon vergeben.',
    });
    for (let i = 0; i < 5; i++) room = handle(room, 0, { type: 'addBot' }, rng).room;
    expect(new Set(room.seats.map((s) => s.name)).size).toBe(6);
    expect(joinRoom(room, 'Ben', TOKENS[1] ?? '')).toEqual({ error: 'Der Tisch ist voll.' });
    expect(errorsFor(handle(room, 0, { type: 'addBot' }, rng), 0)).toHaveLength(1);
  });

  it('lässt in ein laufendes Spiel nur per Rückkehr', () => {
    const { room } = startedRoom();
    expect(joinRoom(room, 'Cleo', '22222222-2222-4222-8222-222222222222')).toEqual({
      error: 'Das Spiel läuft schon.',
    });
    const back = entered(resumeRoom(disconnect(room, 1, 0).room, TOKENS[1] ?? ''));
    expect(back.seat).toBe(1);
    expect(messagesFor(back.outbox, 1, 'update')).toHaveLength(1);
    expect(resumeRoom(room, '33333333-3333-4333-8333-333333333333')).toEqual({
      error: 'Dieser Platz ist nicht mehr frei.',
    });
  });
});

describe('Gastgeber-Rechte', () => {
  it('erlaubt nur dem Gastgeber Bots, Stufe und Start', () => {
    const rng = createRng(1);
    const room = entered(
      joinRoom(create('Anna', TOKENS[0] ?? '').room, 'Ben', TOKENS[1] ?? ''),
    ).room;
    for (const message of [
      { type: 'addBot' },
      { type: 'setLevel', level: 'stark' },
      { type: 'start' },
      { type: 'next' },
    ] satisfies ClientMessage[]) {
      const result = handle(room, 1, message, rng);
      expect(errorsFor(result, 1)).toHaveLength(1);
      expect(result.room).toBe(room);
    }
  });

  it('meldet verschobenen Menschen ihren neuen Platz, wenn ein Bot vor ihnen entfernt wird', () => {
    const rng = createRng(1);
    let room = create('Anna', TOKENS[0] ?? '').room;
    room = handle(room, 0, { type: 'addBot' }, rng).room;
    room = entered(joinRoom(room, 'Ben', TOKENS[1] ?? '')).room;
    const result = handle(room, 0, { type: 'removeBot', seat: 1 }, rng);
    expect(result.room.seats.map((s) => s.name)).toEqual(['Anna', 'Ben']);
    expect(messagesFor(result.outbox, 1, 'joined')).toEqual([
      { type: 'joined', room: 'ABCD', game: 'blanko', seat: 1, token: TOKENS[1] },
    ]);
  });
});

/** Ein Schritt am Tisch: Bots über applyAutomatic, Menschen per Nachricht mit dem gewählten Zug. */
function step(room: Room, rng: Rng, choose: (legal: readonly Action[]) => Action): RoomResult {
  const game = gameOf(room);
  if (game === null) throw new Error('kein Spiel');
  const auto = automaticMove(room, 0);
  if (auto !== null) {
    return applyAutomatic(room, auto.seat, choose(actionsOf(auto.legal)), rng, 0);
  }
  return handle(room, game.current, { type: 'action', action: choose(legalActions(game)) }, rng);
}

const first = (legal: readonly Action[]): Action => {
  const action = legal[0];
  if (action === undefined) throw new Error('kein Zug');
  return action;
};

/** Klopft, sobald es geht; sonst der erste erlaubte Zug. So endet jede Runde schnell. */
const knockEarly = (legal: readonly Action[]): Action =>
  legal.find((a) => a.type === 'knock') ?? first(legal);

describe('Datenschutz am Tisch', () => {
  it('schickt jedem Platz genau seine Sicht und keine Karte, die er nicht kennt', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let { room, outbox } = startedRoom(seed);
      const rng = createRng(seed + 100);
      for (let i = 0; i < 40 && room.phase === 'playing'; i++) {
        const game = gameOf(room);
        if (game === null) break;
        for (const { seat, message } of outbox) {
          if (message.type !== 'update') continue;
          expect(message.view).toEqual(getPlayerView(game, seat));
          const secret = secretCards(game, seat);
          for (const id of serializedCardIds(message)) expect(secret.has(id)).toBe(false);
        }
        ({ room, outbox } = step(room, rng, first));
      }
    }
  });

  it('gibt erlaubte Züge nur dem Platz, der am Zug ist', () => {
    const { room, outbox } = startedRoom();
    const current = gameOf(room)?.current;
    for (const { seat, message } of outbox) {
      if (message.type === 'update') expect(message.legal.length > 0).toBe(seat === current);
    }
  });
});

describe('Züge', () => {
  it('lehnt Züge außerhalb der Reihe und unerlaubte Züge ab', () => {
    const { room } = startedRoom(3);
    const rng = createRng(1);
    const current = gameOf(room)?.current ?? 0;
    const other = current === 0 ? 1 : 0;
    const outOfTurn = handle(room, other, { type: 'action', action: { type: 'draw' } }, rng);
    expect(outOfTurn.room).toBe(room);
    expect(errorsFor(outOfTurn, other)).toEqual([{ type: 'error', text: 'Du bist nicht am Zug.' }]);
    if (room.seats[current]?.kind === 'human') {
      const illegal = handle(
        room,
        current,
        { type: 'action', action: { type: 'keep', slot: 0 } },
        rng,
      );
      expect(errorsFor(illegal, current)).toEqual([
        { type: 'error', text: 'Dieser Zug ist nicht erlaubt.' },
      ]);
    }
  });

  it('lässt niemanden für einen Bot ziehen', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { room } = startedRoom(seed);
      if (gameOf(room)?.current !== 2) continue;
      for (const seat of [0, 1]) {
        expect(
          errorsFor(
            handle(room, seat, { type: 'action', action: { type: 'draw' } }, createRng(1)),
            seat,
          ),
        ).toHaveLength(1);
      }
      expect(automaticMove(room, 0)?.seat).toBe(2);
    }
  });

  it('wertet eine Runde, bucht die Punkte und startet auf Wunsch des Gastgebers die nächste', () => {
    let { room } = startedRoom(5);
    const rng = createRng(9);
    let result: RoomResult = { room, outbox: [] };
    for (let i = 0; i < 200 && room.phase === 'playing'; i++) {
      result = step(room, rng, knockEarly);
      room = result.room;
    }
    expect(room.phase).toBe('scored');
    expect(messagesFor(result.outbox, 0, 'scored')).toHaveLength(1);
    expect(room.board?.totals.reduce((a, b) => a + b, 0)).toBe(0);
    expect(room.board?.round).toBe(2);
    expect(errorsFor(handle(room, 1, { type: 'next' }, rng), 1)).toHaveLength(1);
    const next = handle(room, 0, { type: 'next' }, rng);
    expect(next.room.phase).toBe('playing');
    expect(messagesFor(next.outbox, 1, 'update')).toHaveLength(1);
  });
});

describe('Abwesende Spieler', () => {
  /** Gestarteter Raum, in dem Ben (Platz 1) zu Beginn seines Zuges ist. */
  function bensTurn(): { room: Room; game: GameState } {
    for (let seed = 1; seed <= 50; seed++) {
      let { room } = startedRoom(seed);
      const rng = createRng(seed);
      for (let i = 0; i < 20 && gameOf(room)?.current !== 1; i++)
        room = step(room, rng, first).room;
      const game = gameOf(room);
      if (game?.current === 1 && game.phase.kind === 'turnStart') return { room, game };
    }
    throw new Error('Ben kommt nie dran');
  }

  it('lässt nach einer Minute einen Bot mit vollem Wissen für einen abwesenden Menschen ziehen', () => {
    const { room: present, game } = bensTurn();
    expect(automaticFrom(present)).toBeNull();
    const room = disconnect(present, 1, 1000).room;
    expect(automaticFrom(room)).toBe(1000 + ABSENT_MS);
    expect(automaticMove(room, 1000 + ABSENT_MS - 1)).toBeNull();
    const move = automaticMove(room, 1000 + ABSENT_MS);
    expect(move?.seat).toBe(1);
    expect(move?.view).toEqual(getPlayerView(game, 1));
    const result = applyAutomatic(
      room,
      1,
      first(actionsOf(move?.legal ?? [])),
      createRng(1),
      1000 + ABSENT_MS,
    );
    expect(result.room.state).not.toBe(game);
    expect(messagesFor(result.outbox, 0, 'update')).toHaveLength(1);
  });

  it('gibt den Platz zurück, sobald der Mensch wieder da ist', () => {
    const away = disconnect(bensTurn().room, 1, 0).room;
    const back = entered(resumeRoom(away, TOKENS[1] ?? '')).room;
    expect(automaticFrom(back)).toBeNull();
    expect(automaticMove(back, 10 * ABSENT_MS)).toBeNull();
    // Ein Bot-Zug, der noch gerechnet wurde, verfällt; Ben zieht selbst.
    expect(applyAutomatic(back, 1, { type: 'draw' }, createRng(1), 10 * ABSENT_MS).room).toBe(back);
  });
});

describe('Verlassen und Ersetzen', () => {
  it('nimmt in der Lobby den Platz weg und gibt das Amt des Gastgebers weiter', () => {
    const rng = createRng(1);
    let room = create('Anna', TOKENS[0] ?? '').room;
    room = entered(joinRoom(room, 'Ben', TOKENS[1] ?? '')).room;
    room = handle(room, 0, { type: 'addBot' }, rng).room;
    const result = handle(room, 0, { type: 'leave' }, rng);
    expect(result.room.seats.map((s) => s.name)).toEqual(['Ben', 'Karl']);
    expect(result.room.host).toBe(0);
    // Ben rückt auf Platz 0 und erfährt das.
    expect(messagesFor(result.outbox, 0, 'joined')).toEqual([
      { type: 'joined', room: 'ABCD', game: 'blanko', seat: 0, token: TOKENS[1] },
    ]);
    expect(messagesFor(result.outbox, 0, 'lobby')).toHaveLength(1);
  });

  it('lässt im Spiel einen Bot auf demselben Platz weiterspielen', () => {
    const { room } = startedRoom(2);
    const rng = createRng(1);
    const result = handle(room, 1, { type: 'leave' }, rng);
    expect(result.room.seats[1]).toMatchObject({ name: 'Ben', kind: 'bot', token: null });
    expect(gameOf(result.room)).toBe(gameOf(room));
    const lobby = messagesFor(result.outbox, 0, 'lobby')[0];
    expect(lobby).toMatchObject({
      seats: [{ bot: false }, { name: 'Ben', bot: true }, { bot: true }],
    });
    // Ist er am Zug, rechnet jetzt ein Bot für ihn.
    for (let seed = 1; seed <= 30; seed++) {
      const started = startedRoom(seed).room;
      if (gameOf(started)?.current !== 1) continue;
      const left = handle(started, 1, { type: 'leave' }, rng).room;
      expect(automaticMove(left, 0)?.seat).toBe(1);
      return;
    }
    throw new Error('Ben kommt nie als Erster dran');
  });

  it('lässt nur den Gastgeber andere Menschen entfernen', () => {
    const { room } = startedRoom(3);
    const rng = createRng(1);
    expect(errorsFor(handle(room, 1, { type: 'kick', seat: 0 }, rng), 1)).toHaveLength(1);
    expect(errorsFor(handle(room, 0, { type: 'kick', seat: 0 }, rng), 0)).toHaveLength(1);
    expect(errorsFor(handle(room, 0, { type: 'kick', seat: 2 }, rng), 0)).toHaveLength(1);
    const kicked = handle(room, 0, { type: 'kick', seat: 1 }, rng);
    expect(kicked.room.seats[1]?.kind).toBe('bot');
    expect(errorsFor(kicked, 0)).toHaveLength(0);
  });

  it('ersetzt nach fünf Minuten Abwesenheit endgültig, solange noch jemand verbunden ist', () => {
    const { room } = startedRoom(4);
    const away = disconnect(room, 1, 1000).room;
    expect(replaceAbsent(away, 1000 + REPLACE_AFTER_MS - 1).room).toBe(away);
    const replaced = replaceAbsent(away, 1000 + REPLACE_AFTER_MS);
    expect(replaced.room.seats[1]).toMatchObject({ name: 'Ben', kind: 'bot' });
    expect(messagesFor(replaced.outbox, 0, 'lobby')).toHaveLength(1);
    // Sind alle weg, bleiben die Plätze (Neustart aller Handys).
    const nobody = disconnect(away, 0, 1000).room;
    expect(replaceAbsent(nobody, 1000 + 10 * REPLACE_AFTER_MS).room).toBe(nobody);
  });

  it('meldet, wenn kein Mensch mehr am Tisch sitzt', () => {
    const rng = createRng(1);
    const room = handle(create('Anna', TOKENS[0] ?? '').room, 0, { type: 'addBot' }, rng).room;
    expect(hasHumans(room)).toBe(true);
    expect(hasHumans(handle(room, 0, { type: 'leave' }, rng).room)).toBe(false);
  });
});
