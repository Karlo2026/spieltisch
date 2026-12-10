import {
  expectArray,
  expectInteger,
  expectKeys,
  expectNumber,
  expectRecord,
  expectString,
  ValidationError,
} from '@spieltisch/core';
import {
  MAX_NAME_LENGTH,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  type ClientMessage,
  type LevelInfo,
  type RoomPhase,
  type SeatInfo,
  type ServerMessage,
} from './messages.ts';

/** Größter sinnvoller Platz- oder Spielerindex; Strafkarten verlängern Hände über 4 Plätze hinaus. */
const MAX_INDEX = 63;
const ROOM_CODE_PATTERN = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${String(ROOM_CODE_LENGTH)}}$`);
const TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const GAME_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

const index = (value: unknown, path: string): number => expectInteger(value, path, 0, MAX_INDEX);

/** Name getrimmt, 1 bis 16 Zeichen, ohne Steuerzeichen. */
export function parseName(value: unknown, path = 'name'): string {
  if (typeof value !== 'string') throw new ValidationError(`${path}: Text erwartet`);
  const name = value.trim();
  // eslint-disable-next-line no-control-regex -- Steuerzeichen sind genau das, was hier abgelehnt wird.
  if (name.length === 0 || name.length > MAX_NAME_LENGTH || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new ValidationError(`${path}: 1 bis ${String(MAX_NAME_LENGTH)} Zeichen erwartet`);
  }
  return name;
}

/** Raumcode, Kleinbuchstaben und Leerraum werden toleriert. */
export function parseRoomCode(value: unknown, path = 'room'): string {
  if (typeof value !== 'string') throw new ValidationError(`${path}: Text erwartet`);
  const code = value.trim().toUpperCase();
  if (!ROOM_CODE_PATTERN.test(code)) {
    throw new ValidationError(`${path}: ungültiger Raumcode`);
  }
  return code;
}

function parseToken(value: unknown, path: string): string {
  if (typeof value !== 'string' || !TOKEN_PATTERN.test(value)) {
    throw new ValidationError(`${path}: ungültiger Schlüssel`);
  }
  return value;
}

/** Kennung eines Spiels, etwa `blanko`; ob es das Spiel gibt, entscheidet der Server. */
function parseGame(value: unknown, path = 'game'): string {
  if (typeof value !== 'string' || !GAME_PATTERN.test(value)) {
    throw new ValidationError(`${path}: ungültige Spielkennung`);
  }
  return value;
}

/**
 * Prüft eine eingehende Nachricht vollständig; der Server traut nichts, was ein Browser schickt.
 * Zug und Vorschau prüft danach das Spielmodul.
 */
export function parseClientMessage(value: unknown): ClientMessage {
  const raw = expectRecord(value, 'message');
  const only = (...keys: string[]): void => {
    expectKeys(raw, ['type', ...keys], 'message');
  };
  switch (raw.type) {
    case 'create':
      only('game', 'name');
      return { type: 'create', game: parseGame(raw.game), name: parseName(raw.name) };
    case 'info':
      only('room');
      return { type: 'info', room: parseRoomCode(raw.room) };
    case 'join':
      only('room', 'name');
      return { type: 'join', room: parseRoomCode(raw.room), name: parseName(raw.name) };
    case 'resume':
      only('room', 'token');
      return {
        type: 'resume',
        room: parseRoomCode(raw.room),
        token: parseToken(raw.token, 'token'),
      };
    case 'removeBot':
      only('seat');
      return { type: 'removeBot', seat: index(raw.seat, 'seat') };
    case 'kick':
      only('seat');
      return { type: 'kick', seat: index(raw.seat, 'seat') };
    case 'setLevel':
      only('level');
      return { type: 'setLevel', level: expectString(raw.level, 'level') };
    case 'action':
      only('action');
      if (!('action' in raw)) throw new ValidationError('action: fehlt');
      return { type: 'action', action: raw.action };
    case 'preview':
      only('data');
      return { type: 'preview', data: raw.data };
    case 'addBot':
    case 'leave':
    case 'start':
    case 'next':
    case 'ping':
      only();
      return { type: raw.type };
    default:
      throw new ValidationError('message.type: unbekannte Nachricht');
  }
}

const numbers = (value: unknown, path: string): number[] =>
  expectArray(value, path).map((n, i) => expectNumber(n, `${path}[${String(i)}]`));

function parseSeat(value: unknown, i: number): SeatInfo {
  const raw = expectRecord(value, `seats[${String(i)}]`);
  if (typeof raw.bot !== 'boolean' || typeof raw.connected !== 'boolean') {
    throw new ValidationError(`seats[${String(i)}]: bot/connected erwartet`);
  }
  return { name: expectString(raw.name, 'name'), bot: raw.bot, connected: raw.connected };
}

function parseLevelInfo(value: unknown, i: number): LevelInfo {
  const raw = expectRecord(value, `levels[${String(i)}]`);
  return { level: expectString(raw.level, 'level'), label: expectString(raw.label, 'label') };
}

function parsePhase(value: unknown): RoomPhase {
  if (value === 'lobby' || value === 'playing' || value === 'scored') return value;
  throw new ValidationError('phase: unbekannt');
}

/**
 * Prüft Nachrichten vom eigenen Server. Die Hülle wird geprüft; Sicht, Ereignisse und Wertung
 * stammen aus dem Spielmodul des Servers und bleiben `unknown`. Das schützt vor Versionskonflikten,
 * nicht vor Angriffen.
 */
export function parseServerMessage(value: unknown): ServerMessage {
  const raw = expectRecord(value, 'message');
  switch (raw.type) {
    case 'roomInfo':
      return { type: 'roomInfo', room: parseRoomCode(raw.room), game: parseGame(raw.game) };
    case 'joined':
      return {
        type: 'joined',
        room: parseRoomCode(raw.room),
        game: parseGame(raw.game),
        seat: index(raw.seat, 'seat'),
        token: parseToken(raw.token, 'token'),
      };
    case 'lobby':
      return {
        type: 'lobby',
        game: parseGame(raw.game),
        minPlayers: index(raw.minPlayers, 'minPlayers'),
        maxPlayers: index(raw.maxPlayers, 'maxPlayers'),
        seats: expectArray(raw.seats, 'seats').map(parseSeat),
        host: index(raw.host, 'host'),
        level: expectString(raw.level, 'level'),
        levels: expectArray(raw.levels, 'levels').map(parseLevelInfo),
        phase: parsePhase(raw.phase),
      };
    case 'update':
      return {
        type: 'update',
        names: expectArray(raw.names, 'names').map((n) => expectString(n, 'names')),
        totals: numbers(raw.totals, 'totals'),
        round: index(raw.round, 'round'),
        view: expectRecord(raw.view, 'view'),
        events: expectArray(raw.events, 'events'),
        legal: expectArray(raw.legal, 'legal'),
      };
    case 'scored':
      return { type: 'scored', score: expectRecord(raw.score, 'score') };
    case 'preview':
      return { type: 'preview', seat: index(raw.seat, 'seat'), data: raw.data };
    case 'error':
      return { type: 'error', text: expectString(raw.text, 'text') };
    default:
      throw new ValidationError('message.type: unbekannte Nachricht');
  }
}
