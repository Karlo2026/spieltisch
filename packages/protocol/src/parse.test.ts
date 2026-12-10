import { describe, expect, it } from 'vitest';
import { parseClientMessage, parseName, parseRoomCode, parseServerMessage } from './parse.ts';

const TOKEN = '123e4567-e89b-42d3-a456-426614174000';

describe('parseClientMessage', () => {
  it('liest alle Nachrichtentypen', () => {
    expect(parseClientMessage({ type: 'create', game: 'kniffel', name: '  Anna ' })).toEqual({
      type: 'create',
      game: 'kniffel',
      name: 'Anna',
    });
    expect(parseClientMessage({ type: 'info', room: 'abcd' })).toEqual({
      type: 'info',
      room: 'ABCD',
    });
    expect(parseClientMessage({ type: 'join', room: 'abcd', name: 'Ben' })).toEqual({
      type: 'join',
      room: 'ABCD',
      name: 'Ben',
    });
    expect(parseClientMessage({ type: 'resume', room: 'XY23', token: TOKEN })).toMatchObject({
      type: 'resume',
    });
    expect(parseClientMessage({ type: 'removeBot', seat: 2 })).toEqual({
      type: 'removeBot',
      seat: 2,
    });
    expect(parseClientMessage({ type: 'setLevel', level: 'stark' })).toEqual({
      type: 'setLevel',
      level: 'stark',
    });
    expect(parseClientMessage({ type: 'kick', seat: 1 })).toEqual({ type: 'kick', seat: 1 });
    for (const type of ['addBot', 'leave', 'start', 'next', 'ping'] as const) {
      expect(parseClientMessage({ type })).toEqual({ type });
    }
  });

  it('reicht Zug und Vorschau unverändert weiter; das Spielmodul prüft sie', () => {
    const action = { type: 'blindSwap', slot: 0, target: 1, targetSlot: 3 };
    expect(parseClientMessage({ type: 'action', action })).toEqual({ type: 'action', action });
    expect(parseClientMessage({ type: 'preview', data: [true, false] })).toEqual({
      type: 'preview',
      data: [true, false],
    });
  });

  it.each([
    ['kein Objekt', 'hallo'],
    ['unbekannter Typ', { type: 'cheat' }],
    ['unbekanntes Feld', { type: 'start', extra: 1 }],
    ['Zug fehlt', { type: 'action' }],
    ['Zug mit zusätzlichem Feld der Hülle', { type: 'action', action: {}, extra: 1 }],
    ['Spielkennung leer', { type: 'create', game: '', name: 'A' }],
    ['Spielkennung mit Großbuchstaben', { type: 'create', game: 'Kniffel', name: 'A' }],
    ['Spielkennung fehlt', { type: 'create', name: 'A' }],
    ['negativer Platz', { type: 'removeBot', seat: -1 }],
    ['kick ohne Platz', { type: 'kick' }],
    ['leave mit Feld', { type: 'leave', seat: 1 }],
    ['Platz keine ganze Zahl', { type: 'removeBot', seat: 1.5 }],
    ['falscher Schlüssel', { type: 'resume', room: 'ABCD', token: 'x' }],
    ['alter Typ nextRound', { type: 'nextRound' }],
  ])('lehnt ab: %s', (_label, message) => {
    expect(() => parseClientMessage(message)).toThrow();
  });
});

describe('Namen und Raumcodes', () => {
  it('trimmt Namen und erlaubt höchstens 16 Zeichen ohne Steuerzeichen', () => {
    expect(parseName('  Grete  ')).toBe('Grete');
    expect(() => parseName('   ')).toThrow();
    expect(() => parseName('x'.repeat(17))).toThrow();
    expect(() => parseName('a\u0007b')).toThrow();
  });

  it('kennt nur Raumcodes ohne verwechselbare Zeichen', () => {
    expect(parseRoomCode(' k7m2 ')).toBe('K7M2');
    for (const bad of ['ABC', 'ABCDE', 'AB0D', 'ABOD', 'AB1D', 'ABID', 'ABLD']) {
      expect(() => parseRoomCode(bad)).toThrow();
    }
  });
});

describe('parseServerMessage', () => {
  const lobby = {
    type: 'lobby',
    game: 'blanko',
    minPlayers: 2,
    maxPlayers: 6,
    seats: [{ name: 'Anna', bot: false, connected: true }],
    host: 0,
    level: 'mittel',
    levels: [{ level: 'mittel', label: 'Mittel' }],
    phase: 'lobby',
  };

  it('liest Lobby, Raumauskunft, Beitritt und Fehler', () => {
    expect(parseServerMessage(lobby)).toEqual(lobby);
    expect(parseServerMessage({ type: 'roomInfo', room: 'ABCD', game: 'kniffel' })).toEqual({
      type: 'roomInfo',
      room: 'ABCD',
      game: 'kniffel',
    });
    const joined = { type: 'joined', room: 'ABCD', game: 'blanko', seat: 1, token: TOKEN };
    expect(parseServerMessage(joined)).toEqual(joined);
    expect(parseServerMessage({ type: 'error', text: 'Nein' })).toEqual({
      type: 'error',
      text: 'Nein',
    });
    expect(() => parseServerMessage({ ...lobby, phase: 'irgendwas' })).toThrow();
    expect(() => parseServerMessage({ ...lobby, game: 'X' })).toThrow();
  });

  it('prüft die Hülle eines Updates und lässt die Nutzlast des Spiels durch', () => {
    const update = {
      type: 'update',
      names: ['Anna', 'Karl'],
      totals: [2, -2],
      round: 3,
      view: { beliebig: true },
      events: [{ type: 'x' }],
      legal: [],
    };
    expect(parseServerMessage(update)).toEqual(update);
    expect(() => parseServerMessage({ ...update, totals: ['a'] })).toThrow();
    expect(() => parseServerMessage({ ...update, view: 5 })).toThrow();
    expect(() => parseServerMessage({ type: 'scored', score: 5 })).toThrow();
    expect(parseServerMessage({ type: 'preview', seat: 0, data: [true] })).toEqual({
      type: 'preview',
      seat: 0,
      data: [true],
    });
  });
});
