import { createRng, type Rng } from '@spieltisch/core';
import {
  parseClientMessage,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  type ServerMessage,
} from '@spieltisch/protocol';
import type { BotJob, Driver } from './driver.ts';
import {
  applyAutomatic,
  automaticFrom,
  automaticMove,
  createRoom,
  disconnect,
  handle,
  hasHumans,
  joinRoom,
  replaceAbsent,
  resumeRoom,
  type Room,
  type RoomResult,
} from './room.ts';

/** Eine Verbindung zu einem Browser, wie der Hub sie braucht. */
export interface Client {
  send(message: ServerMessage): void;
  close(): void;
}

/** Rechnet einen Bot-Zug, in Produktion in einem worker_thread. */
export type BotRunner = (job: Omit<BotJob, 'id'>) => Promise<unknown>;

export interface HubOptions {
  /** Die Spiele, die der Server kennt; ein Raum hat genau eines davon. */
  readonly games: readonly Driver[];
  readonly runBot: BotRunner;
  /** Sichtbare Pause vor jedem Bot-Zug. */
  readonly botPauseMs: number;
  readonly now: () => number;
  readonly randomToken: () => string;
  readonly randomInt: (maxExclusive: number) => number;
}

/** Ein Raum ohne verbundene Menschen wird nach dieser Zeit gelöscht. */
export const EMPTY_ROOM_MS = 30 * 60_000;
/** Drosselung: höchstens so viele Nachrichten je Verbindung und Zeitfenster. */
const RATE_LIMIT = { messages: 40, windowMs: 10_000 };

interface RoomEntry {
  room: Room;
  /** Zufall des Raums; liegt hier statt im Raum, damit die Raum-Logik ein Reducer bleibt. */
  readonly rng: Rng;
  /** Verbundene Browser je Platz-Schlüssel (Token); Plätze können sich in der Lobby verschieben. */
  readonly clients: Map<string, Client>;
  /** Seit wann kein Mensch mehr verbunden ist, sonst null. */
  emptySince: number | null;
  /** Ein Bot-Zug ist geplant oder wird gerechnet. */
  botBusy: boolean;
}

/** Zustand einer einzelnen Verbindung. */
export interface Session {
  receive(text: string): void;
  close(): void;
}

/**
 * Hält alle Räume im Speicher, verteilt Nachrichten an die richtigen Plätze und plant Bot-Züge.
 * Die Spielregeln stecken in den Spielmodulen (über `driver.ts`), die Raumregeln in room.ts; hier
 * geht es nur um Verbindungen, Zeit und Speicher.
 */
export class Hub {
  private readonly rooms = new Map<string, RoomEntry>();
  private readonly options: HubOptions;

  constructor(options: HubOptions) {
    this.options = options;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  connect(client: Client): Session {
    let joined: { code: string; token: string } | null = null;
    const sent: number[] = [];
    return {
      receive: (text) => {
        const now = this.options.now();
        sent.push(now);
        while ((sent[0] ?? now) <= now - RATE_LIMIT.windowMs) sent.shift();
        if (sent.length > RATE_LIMIT.messages) {
          client.send({ type: 'error', text: 'Zu viele Nachrichten.' });
          client.close();
          return;
        }
        try {
          const message = parseClientMessage(JSON.parse(text));
          joined = this.dispatch(client, joined, message) ?? joined;
        } catch (e) {
          client.send({
            type: 'error',
            text: e instanceof Error ? e.message : 'Ungültige Nachricht.',
          });
        }
      },
      close: () => {
        if (joined !== null) this.leave(joined.code, joined.token, client);
      },
    };
  }

  /** Verarbeitet eine geprüfte Nachricht; liefert den Raum, in dem die Verbindung jetzt sitzt. */
  private dispatch(
    client: Client,
    joined: { code: string; token: string } | null,
    message: ReturnType<typeof parseClientMessage>,
  ): { code: string; token: string } | null {
    if (message.type === 'info') {
      const entry = this.rooms.get(message.room);
      if (entry === undefined) throw new Error('Diesen Raum gibt es nicht (mehr).');
      client.send({ type: 'roomInfo', room: message.room, game: entry.room.driver.id });
      return null;
    }
    if (message.type === 'create') {
      if (joined !== null) throw new Error('Du bist schon in einem Raum.');
      const driver = this.options.games.find((g) => g.id === message.game);
      if (driver === undefined) throw new Error('Dieses Spiel gibt es nicht.');
      const code = this.newCode();
      const token = this.options.randomToken();
      const result = createRoom(driver, code, message.name, token);
      const entry: RoomEntry = {
        room: result.room,
        rng: createRng(this.options.randomInt(2 ** 31)),
        clients: new Map([[token, client]]),
        emptySince: null,
        botBusy: false,
      };
      this.rooms.set(code, entry);
      this.deliver(entry, result);
      return { code, token };
    }
    if (message.type === 'join' || message.type === 'resume') {
      if (joined !== null) throw new Error('Du bist schon in einem Raum.');
      const entry = this.rooms.get(message.room);
      if (entry === undefined) throw new Error('Diesen Raum gibt es nicht (mehr).');
      const token = message.type === 'join' ? this.options.randomToken() : message.token;
      const result =
        message.type === 'join'
          ? joinRoom(entry.room, message.name, token)
          : resumeRoom(entry.room, token);
      if ('error' in result) throw new Error(result.error);
      // Ein zweiter Tab mit demselben Platz übernimmt; der alte wird getrennt.
      const previous = entry.clients.get(token);
      if (previous !== undefined && previous !== client) {
        previous.send({
          type: 'error',
          text: 'Dieser Platz wurde in einem anderen Fenster geöffnet.',
        });
        previous.close();
      }
      entry.clients.set(token, client);
      entry.emptySince = null;
      this.deliver(entry, result);
      return { code: message.room, token };
    }
    if (joined === null) throw new Error('Erst einen Raum erstellen oder beitreten.');
    const entry = this.rooms.get(joined.code);
    const seat = entry?.room.seats.findIndex((s) => s.token === joined.token) ?? -1;
    if (entry === undefined || seat === -1) throw new Error('Dieser Raum ist nicht mehr da.');
    const result = handle(entry.room, seat, message, entry.rng);
    if (message.type === 'leave') {
      // Wer geht, bekommt nichts mehr; seine Verbindung wird sauber beendet.
      entry.clients.delete(joined.token);
      client.close();
    } else if (message.type === 'kick') {
      const target = entry.room.seats[message.seat];
      const removed = target?.kind === 'human' && result.room !== entry.room ? target.token : null;
      if (removed !== null) {
        const kicked = entry.clients.get(removed);
        entry.clients.delete(removed);
        kicked?.send({ type: 'error', text: 'Du wurdest vom Gastgeber entfernt.' });
        kicked?.close();
      }
    }
    this.deliver(entry, result);
    this.dropEmpty(joined.code, entry);
    return message.type === 'leave' ? null : joined;
  }

  private leave(code: string, token: string, client: Client): void {
    const entry = this.rooms.get(code);
    if (entry === undefined || entry.clients.get(token) !== client) return;
    entry.clients.delete(token);
    const seat = entry.room.seats.findIndex((s) => s.token === token);
    if (seat !== -1) this.deliver(entry, disconnect(entry.room, seat, this.options.now()));
    if (entry.clients.size === 0) entry.emptySince = this.options.now();
  }

  /** Übernimmt den neuen Raum, verschickt die Nachrichten und plant gegebenenfalls einen Bot-Zug. */
  private deliver(entry: RoomEntry, result: RoomResult): void {
    entry.room = result.room;
    for (const { seat, message } of result.outbox) {
      const token = entry.room.seats[seat]?.token;
      if (token !== null && token !== undefined) entry.clients.get(token)?.send(message);
    }
    this.scheduleBot(entry);
  }

  /**
   * Plant den nächsten automatischen Zug: für einen Bot nach einer sichtbaren Pause, für einen
   * abwesenden Menschen, sobald er ABSENT_MS weg ist. Erst beim Auslösen wird geprüft, ob der Tisch
   * noch darauf wartet; ein zurückgekehrter Mensch zieht dann selbst.
   */
  private scheduleBot(entry: RoomEntry): void {
    if (entry.botBusy) return;
    const from = automaticFrom(entry.room);
    if (from === null) return;
    entry.botBusy = true;
    const state = entry.room.state;
    const delay = Math.max(this.options.botPauseMs, from - this.options.now());
    setTimeout(() => {
      // Ein inzwischen gelöschter Raum spielt nicht unsichtbar weiter.
      if (this.rooms.get(entry.room.code) !== entry) return;
      const move = automaticMove(entry.room, this.options.now());
      if (move === null || entry.room.state !== state) {
        entry.botBusy = false;
        this.scheduleBot(entry);
        return;
      }
      void this.options
        .runBot({
          game: entry.room.driver.id,
          level: move.level,
          view: move.view,
          legal: move.legal,
          seed: entry.rng.nextInt(2 ** 31),
        })
        .then(
          (action) => {
            entry.botBusy = false;
            if (entry.room.state !== state) {
              this.scheduleBot(entry);
              return;
            }
            const now = this.options.now();
            this.deliver(entry, applyAutomatic(entry.room, move.seat, action, entry.rng, now));
          },
          () => {
            entry.botBusy = false;
          },
        );
    }, delay);
  }

  /** Ein Raum, in dem kein Mensch mehr sitzt, spielt nicht weiter. */
  private dropEmpty(code: string, entry: RoomEntry): void {
    if (!hasHumans(entry.room)) this.rooms.delete(code);
  }

  /**
   * Räumt auf: Menschen, die zu lange weg sind, werden durch Bots ersetzt (in der Lobby entfernt),
   * und Räume, in denen seit EMPTY_ROOM_MS kein Mensch mehr verbunden ist, werden gelöscht.
   */
  sweep(): void {
    const now = this.options.now();
    for (const [code, entry] of this.rooms) {
      const result = replaceAbsent(entry.room, now);
      if (result.room !== entry.room) {
        this.deliver(entry, result);
        this.dropEmpty(code, entry);
      }
    }
    for (const [code, entry] of this.rooms) {
      if (entry.emptySince !== null && now - entry.emptySince >= EMPTY_ROOM_MS)
        this.rooms.delete(code);
    }
  }

  private newCode(): string {
    for (;;) {
      const code = Array.from(
        { length: ROOM_CODE_LENGTH },
        () => ROOM_CODE_ALPHABET[this.options.randomInt(ROOM_CODE_ALPHABET.length)] ?? 'A',
      ).join('');
      if (!this.rooms.has(code)) return code;
    }
  }
}
