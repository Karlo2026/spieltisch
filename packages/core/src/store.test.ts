import { describe, expect, it } from 'vitest';
import { createStore, type KeyValueStorage } from './store.ts';

const memory = (): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
};

const asNumber = (data: unknown): number | null => (typeof data === 'number' ? data : null);

describe('createStore', () => {
  it('speichert unter <spiel>.<name>.v1 und liest zurück', () => {
    const storage = memory();
    const store = createStore('demo', () => storage);
    store.save('wert', 7);
    expect(storage.data.get('demo.wert.v1')).toBe('7');
    expect(store.load('wert', asNumber, 0)).toBe(7);
  });

  it('liefert den Ersatzwert bei fehlenden, abgelehnten oder kaputten Daten', () => {
    const storage = memory();
    const store = createStore('demo', () => storage);
    expect(store.load('wert', asNumber, 1)).toBe(1);
    storage.data.set('demo.wert.v1', '"text"');
    expect(store.load('wert', asNumber, 2)).toBe(2);
    storage.data.set('demo.wert.v1', '{kaputt');
    expect(store.load('wert', asNumber, 3)).toBe(3);
  });

  it('löscht bei null und übersteht einen gesperrten Speicher', () => {
    const storage = memory();
    const store = createStore('demo', () => storage);
    store.save('wert', 7);
    store.save('wert', null);
    expect(storage.data.size).toBe(0);
    const locked = createStore('demo', () => {
      throw new Error('gesperrt');
    });
    expect(() => {
      locked.save('wert', 1);
    }).not.toThrow();
    expect(locked.load('wert', asNumber, 5)).toBe(5);
  });
});
