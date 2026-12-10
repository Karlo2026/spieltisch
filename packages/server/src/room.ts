import {
  freeBotName,
  newScoreboard,
  recordScore,
  type Rng,
  type Scoreboard,
  type Standing,
} from '@spieltisch/core';
import {
  REPLACE_AFTER_MS,
  type ClientMessage,
  type LobbyMessage,
  type RoomPhase,
  type ServerMessage,
  type UpdateMessage,
} from '@spieltisch/protocol';
import type { Driver, Mind } from './driver.ts';

interface RoomSeat {
  readonly name: string;
  readonly kind: 'human' | 'bot';
  /** Nur Menschen: Schlüssel, mit dem der Platz nach einem Verbindungsabbruch zurückgeholt wird. */
  readonly token: string | null;
  readonly connected: boolean;
  /** Seit wann ein Mensch nicht verbunden ist (Millisekunden), sonst null. */
  readonly offlineSince: number | null;
}

/**
 * Ein Tisch auf dem Server, für genau ein Spiel (`driver`). Nur hier liegt der vollständige
 * Zustand; Clients sehen ausschließlich die Sicht ihres Platzes. Der Zufallsgenerator liegt beim
 * Server neben dem Raum und wird hereingereicht, damit die Funktionen hier Reducer bleiben.
 *
 * Eine Ausnahme: `minds` sind Bot-Plätze mit Gedächtnis und verändern sich in `play`. Sie gehören
 * zu der laufenden Runde und werden nirgends zurückgespult.
 */
export interface Room {
  readonly code: string;
  readonly driver: Driver;
  readonly seats: readonly RoomSeat[];
  /** Platz des Gastgebers; nur er darf Bots, Stufe, Start und „weiter“. */
  readonly host: number;
  readonly level: string;
  readonly phase: RoomPhase;
  readonly state: unknown;
  readonly minds: readonly Mind[];
  readonly board: Scoreboard | null;
  readonly score: Standing | null;
}

/** Eine Nachricht an einen Platz. Nicht verbundene Plätze verwirft der Server beim Versand. */
export interface Envelope {
  readonly seat: number;
  readonly message: ServerMessage;
}

export interface RoomResult {
  readonly room: Room;
  readonly outbox: readonly Envelope[];
}

/** Ergebnis von Beitritt oder Rückkehr: der eigene Platz oder ein Fehlertext. */
export type EntryResult = (RoomResult & { readonly seat: number }) | { readonly error: string };

/** Ein Zug, den ein Bot für einen Platz rechnen soll. */
export interface AutomaticMove {
  readonly seat: number;
  readonly level: string;
  /** Die Sicht nach dem Filter des Bots. */
  readonly view: unknown;
  readonly legal: readonly unknown[];
}

/** Ist ein Mensch am Zug und so lange nicht verbunden, spielt ein Bot der Raum-Stufe für ihn. */
export const ABSENT_MS = 60_000;
export { REPLACE_AFTER_MS };

const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

const humans = (room: Room): number[] =>
  room.seats.flatMap((seat, index) => (seat.kind === 'human' ? [index] : []));

function lobbyMessage(room: Room): LobbyMessage {
  return {
    type: 'lobby',
    game: room.driver.id,
    minPlayers: room.driver.minPlayers,
    maxPlayers: room.driver.maxPlayers,
    seats: room.seats.map((seat) => ({
      name: seat.name,
      bot: seat.kind === 'bot',
      connected: seat.kind === 'bot' || seat.connected,
    })),
    host: room.host,
    level: room.level,
    levels: room.driver.levels,
    phase: room.phase,
  };
}

const toHumans = (room: Room, message: ServerMessage): Envelope[] =>
  humans(room).map((seat) => ({ seat, message }));

const error = (room: Room, seat: number, text: string): RoomResult => ({
  room,
  outbox: [{ seat, message: { type: 'error', text } }],
});

const joinedMessage = (room: Room, seat: number, token: string): ServerMessage => ({
  type: 'joined',
  room: room.code,
  game: room.driver.id,
  seat,
  token,
});

/** Läuft eine Runde, in der der Platz ziehen darf? */
const turnOf = (room: Room, seat: number): boolean =>
  room.phase === 'playing' &&
  room.state !== null &&
  !room.driver.isOver(room.state) &&
  room.driver.current(room.state) === seat;

/** Stand für genau einen Platz: seine Sicht, die öffentlichen Ereignisse und seine erlaubten Züge. */
function updateFor(room: Room, seat: number, events: readonly unknown[]): UpdateMessage | null {
  const { state, board, driver } = room;
  if (state === null || board === null) return null;
  return {
    type: 'update',
    names: room.seats.map((s) => s.name),
    totals: board.totals,
    // Nach der Wertung zählt der Spielstand schon die nächste Runde.
    round: room.phase === 'scored' ? board.round - 1 : board.round,
    view: driver.viewOf(state, seat),
    events,
    legal: turnOf(room, seat) ? driver.legal(state) : [],
  };
}

function updatesForAll(room: Room, events: readonly unknown[]): Envelope[] {
  return humans(room).flatMap((seat) => {
    const message = updateFor(room, seat, events);
    return message === null ? [] : [{ seat, message }];
  });
}

export function createRoom(driver: Driver, code: string, name: string, token: string): RoomResult {
  const room: Room = {
    code,
    driver,
    seats: [{ name, kind: 'human', token, connected: true, offlineSince: null }],
    host: 0,
    level: driver.defaultLevel,
    phase: 'lobby',
    state: null,
    minds: [],
    board: null,
    score: null,
  };
  return {
    room,
    outbox: [
      { seat: 0, message: joinedMessage(room, 0, token) },
      ...toHumans(room, lobbyMessage(room)),
    ],
  };
}

/** Beitritt in die Lobby; in ein laufendes Spiel kommt man nur per Rückkehr (resume). */
export function joinRoom(room: Room, name: string, token: string): EntryResult {
  if (room.phase !== 'lobby') return { error: 'Das Spiel läuft schon.' };
  if (room.seats.length >= room.driver.maxPlayers) return { error: 'Der Tisch ist voll.' };
  if (room.seats.some((s) => sameName(s.name, name)))
    return { error: `Der Name „${name}“ ist schon vergeben.` };
  const seat = room.seats.length;
  const next: Room = {
    ...room,
    seats: [...room.seats, { name, kind: 'human', token, connected: true, offlineSince: null }],
  };
  return {
    room: next,
    seat,
    outbox: [
      { seat, message: joinedMessage(next, seat, token) },
      ...toHumans(next, lobbyMessage(next)),
    ],
  };
}

/** Rückkehr auf den eigenen Platz, auch mitten im Spiel. */
export function resumeRoom(room: Room, token: string): EntryResult {
  const seat = room.seats.findIndex((s) => s.kind === 'human' && s.token === token);
  const current = room.seats[seat];
  if (current === undefined) return { error: 'Dieser Platz ist nicht mehr frei.' };
  const next: Room = {
    ...room,
    seats: room.seats.map((s, i) =>
      i === seat ? { ...s, connected: true, offlineSince: null } : s,
    ),
  };
  const update = updateFor(next, seat, []);
  const outbox: Envelope[] = [
    { seat, message: joinedMessage(next, seat, token) },
    ...toHumans(next, lobbyMessage(next)),
  ];
  if (update !== null) outbox.push({ seat, message: update });
  if (next.phase === 'scored' && next.score !== null) {
    outbox.push({ seat, message: { type: 'scored', score: next.score } });
  }
  return { room: next, seat, outbox };
}

export function disconnect(room: Room, seat: number, now: number): RoomResult {
  const next: Room = {
    ...room,
    seats: room.seats.map((s, i) =>
      i === seat ? { ...s, connected: false, offlineSince: now } : s,
    ),
  };
  return { room: next, outbox: toHumans(next, lobbyMessage(next)) };
}

function beginRound(room: Room, board: Scoreboard, rng: Rng): RoomResult {
  const { driver } = room;
  const state = driver.start(room.seats.length, board.first, rng);
  const next: Room = {
    ...room,
    phase: 'playing',
    state,
    board,
    score: null,
    // Vergessen gilt nur für Bots; ein vertretener Mensch behält sein volles Wissen.
    minds: room.seats.map((seat) => driver.mind(room.level, seat.kind === 'human')),
  };
  return {
    room: next,
    outbox: [...toHumans(next, lobbyMessage(next)), ...updatesForAll(next, [])],
  };
}

/** Führt einen erlaubten Zug aus; Menschen und Bots landen hier. */
function play(room: Room, action: unknown, rng: Rng): RoomResult {
  const { state: before, board, driver } = room;
  if (before === null || board === null) return { room, outbox: [] };
  const { state, events } = driver.apply(before, action, rng);
  room.minds.forEach((mind, seat) => {
    mind.observe?.(events, () => driver.viewOf(state, seat), rng);
  });
  if (!driver.isOver(state)) {
    const next: Room = { ...room, state };
    return { room: next, outbox: updatesForAll(next, events) };
  }
  const score = driver.score(state, rng);
  const next: Room = {
    ...room,
    state,
    phase: 'scored',
    score,
    board: recordScore(board, score.placementPoints),
  };
  return {
    room: next,
    outbox: [
      ...updatesForAll(next, events),
      ...toHumans(next, { type: 'scored', score }),
      ...toHumans(next, lobbyMessage(next)),
    ],
  };
}

/** Nach dem Entfernen eines Bots rücken spätere Plätze auf; betroffene Menschen erfahren ihren neuen Platz. */
function removeSeat(room: Room, removed: number): RoomResult {
  const seats = room.seats.filter((_, i) => i !== removed);
  const next: Room = { ...room, seats, host: room.host > removed ? room.host - 1 : room.host };
  const moved: Envelope[] = seats.flatMap((seat, i) =>
    seat.kind === 'human' && seat.token !== null && i >= removed
      ? [{ seat: i, message: joinedMessage(next, i, seat.token) }]
      : [],
  );
  return { room: next, outbox: [...moved, ...toHumans(next, lobbyMessage(next))] };
}

/**
 * Ein Mensch geht endgültig (selbst, vom Gastgeber entfernt oder nach zu langer Abwesenheit). In
 * der Lobby verschwindet sein Platz; läuft eine Runde, übernimmt ein Bot denselben Platz mit
 * demselben Namen und dem Wissen des Menschen. War er Gastgeber, geht das Amt an den nächsten
 * Menschen. Gibt es danach keinen Menschen mehr, merkt der Hub, dass der Raum leer ist.
 */
function releaseSeat(room: Room, seat: number): RoomResult {
  const gone = room.seats[seat];
  if (gone?.kind !== 'human') return { room, outbox: [] };
  const wasHost = seat === room.host;
  if (room.phase === 'lobby') {
    const removed = removeSeat(room, seat);
    const remaining = removed.room.seats.findIndex((s) => s.kind === 'human');
    const next: Room =
      wasHost && remaining !== -1 ? { ...removed.room, host: remaining } : removed.room;
    return {
      room: next,
      outbox: [
        ...removed.outbox.filter((e) => e.message.type === 'joined'),
        ...toHumans(next, lobbyMessage(next)),
      ],
    };
  }
  const seats = room.seats.map((s, i) =>
    i === seat
      ? { ...s, kind: 'bot' as const, token: null, connected: true, offlineSince: null }
      : s,
  );
  const heir = seats.findIndex((s) => s.kind === 'human');
  const next: Room = { ...room, seats, host: wasHost && heir !== -1 ? heir : room.host };
  return { room: next, outbox: toHumans(next, lobbyMessage(next)) };
}

/** Wer ist ein Mensch und länger als `REPLACE_AFTER_MS` nicht verbunden? */
function absentTooLong(room: Room, now: number): number[] {
  return room.seats.flatMap((s, i) =>
    s.kind === 'human' &&
    !s.connected &&
    s.offlineSince !== null &&
    now - s.offlineSince >= REPLACE_AFTER_MS
      ? [i]
      : [],
  );
}

/** Ersetzt die zu lange abwesenden Menschen; liefert den neuen Raum und die Nachrichten. */
export function replaceAbsent(room: Room, now: number): RoomResult {
  let result: RoomResult = { room, outbox: [] };
  // Sind alle weg (etwa nach einem Neustart aller Handys), bleiben die Plätze bis zum Aufräumen.
  if (!room.seats.some((s) => s.kind === 'human' && s.connected)) return result;
  // Von hinten, weil in der Lobby beim Entfernen spätere Plätze aufrücken.
  for (const seat of absentTooLong(room, now).reverse()) {
    const next = releaseSeat(result.room, seat);
    result = { room: next.room, outbox: [...result.outbox, ...next.outbox] };
  }
  return result;
}

/** Gibt es noch einen Menschen am Tisch? */
export const hasHumans = (room: Room): boolean => room.seats.some((s) => s.kind === 'human');

/**
 * Kern der Raum-Logik: verarbeitet eine geprüfte Nachricht eines Platzes und liefert den neuen Raum
 * und die zu verschickenden Nachrichten. Beitritt, Rückkehr und Auskunft laufen über joinRoom,
 * resumeRoom und den Hub, weil es vorher noch keinen Platz gibt.
 */
export function handle(room: Room, seat: number, message: ClientMessage, rng: Rng): RoomResult {
  const isHost = seat === room.host;
  const { driver } = room;
  switch (message.type) {
    case 'ping':
      return { room, outbox: [] };
    case 'create':
    case 'join':
    case 'resume':
    case 'info':
      return error(room, seat, 'Du bist schon in diesem Raum.');
    case 'addBot': {
      if (!isHost || room.phase !== 'lobby')
        return error(room, seat, 'Nur der Gastgeber kann vor dem Start Bots hinzufügen.');
      if (room.seats.length >= driver.maxPlayers) return error(room, seat, 'Der Tisch ist voll.');
      const name = freeBotName(room.seats.map((s) => s.name));
      const next: Room = {
        ...room,
        seats: [
          ...room.seats,
          { name, kind: 'bot', token: null, connected: true, offlineSince: null },
        ],
      };
      return { room: next, outbox: toHumans(next, lobbyMessage(next)) };
    }
    case 'removeBot':
      if (!isHost || room.phase !== 'lobby')
        return error(room, seat, 'Nur der Gastgeber kann vor dem Start Bots entfernen.');
      if (room.seats[message.seat]?.kind !== 'bot')
        return error(room, seat, 'Auf diesem Platz sitzt kein Bot.');
      return removeSeat(room, message.seat);
    case 'leave':
      return releaseSeat(room, seat);
    case 'kick': {
      if (!isHost) return error(room, seat, 'Nur der Gastgeber kann Mitspieler entfernen.');
      if (message.seat === seat || room.seats[message.seat]?.kind !== 'human') {
        return error(room, seat, 'Auf diesem Platz sitzt kein anderer Mensch.');
      }
      return releaseSeat(room, message.seat);
    }
    case 'setLevel': {
      if (!isHost || room.phase === 'playing')
        return error(room, seat, 'Nur der Gastgeber kann zwischen den Runden die Stufe wählen.');
      if (!driver.levels.some((l) => l.level === message.level))
        return error(room, seat, 'Unbekannte Stufe.');
      const next: Room = { ...room, level: message.level };
      return { room: next, outbox: toHumans(next, lobbyMessage(next)) };
    }
    case 'start':
      if (!isHost || room.phase !== 'lobby')
        return error(room, seat, 'Nur der Gastgeber kann das Spiel starten.');
      if (room.seats.length < driver.minPlayers)
        return error(room, seat, 'Es braucht mindestens zwei Plätze.');
      return beginRound(room, newScoreboard(room.seats.length, rng), rng);
    case 'next':
      if (!isHost || room.phase !== 'scored' || room.board === null) {
        return error(room, seat, 'Nur der Gastgeber kann weiterspielen.');
      }
      return beginRound(room, room.board, rng);
    case 'action': {
      // Der Treiber prüft, ob ein Zug erlaubt ist, nicht wer ihn schickt. Deshalb hier: nur ein
      // Mensch, nur auf seinem eigenen Platz und nur, wenn er am Zug ist.
      if (room.seats[seat]?.kind !== 'human' || !turnOf(room, seat) || room.state === null) {
        return error(room, seat, 'Du bist nicht am Zug.');
      }
      const action = driver.parseAction(message.action);
      if (action === null || !driver.isLegal(room.state, action)) {
        return error(room, seat, 'Dieser Zug ist nicht erlaubt.');
      }
      return play(room, action, rng);
    }
    case 'preview': {
      // Nur eine Anzeige für die anderen; sie ändert nichts am Spiel.
      const data = turnOf(room, seat) ? driver.parsePreview(message.data) : undefined;
      if (data === undefined || data === null) return { room, outbox: [] };
      return {
        room,
        outbox: humans(room)
          .filter((other) => other !== seat)
          .map((other) => ({ seat: other, message: { type: 'preview', seat, data } })),
      };
    }
  }
}

/**
 * Ab wann der Platz am Zug automatisch gespielt wird: ein Bot sofort, ein abwesender Mensch
 * ABSENT_MS nach dem Verbindungsabbruch. Null, wenn ein verbundener Mensch dran ist oder keine
 * Runde läuft.
 */
export function automaticFrom(room: Room): number | null {
  const { state, driver } = room;
  if (room.phase !== 'playing' || state === null || driver.isOver(state)) return null;
  const seat = room.seats[driver.current(state)];
  if (seat === undefined) return null;
  if (seat.kind === 'bot') return 0;
  return seat.connected || seat.offlineSince === null ? null : seat.offlineSince + ABSENT_MS;
}

/**
 * Der Zug, den jetzt ein Bot rechnen muss: für einen Bot oder einen abwesenden Menschen. Ein
 * vertretener Mensch behält dabei sein volles Wissen; vergessen haben nur Bots.
 */
export function automaticMove(room: Room, now: number): AutomaticMove | null {
  const from = automaticFrom(room);
  const { state, driver } = room;
  if (from === null || from > now || state === null) return null;
  const seat = driver.current(state);
  const view = driver.viewOf(state, seat);
  const mind = room.minds[seat];
  return {
    seat,
    level: room.level,
    view: mind?.perceive?.(view) ?? view,
    legal: driver.legal(state),
  };
}

/**
 * Führt einen von einem Bot gerechneten Zug aus, sofern der Tisch noch auf genau diesen Zug
 * wartet. Ist ein vertretener Mensch inzwischen zurück, macht er den Zug selbst.
 */
export function applyAutomatic(
  room: Room,
  seat: number,
  action: unknown,
  rng: Rng,
  now: number,
): RoomResult {
  const from = automaticFrom(room);
  const { state, driver } = room;
  if (
    from === null ||
    from > now ||
    state === null ||
    driver.current(state) !== seat ||
    !driver.isLegal(state, action)
  ) {
    return { room, outbox: [] };
  }
  return play(room, action, rng);
}
