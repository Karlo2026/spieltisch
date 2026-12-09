import { Buffer } from 'node:buffer';
import { describe, expect, it } from 'vitest';
import { exportData, importData, type EnumerableStorage } from './transfer.ts';

const memory = (
  initial: Record<string, string> = {},
): EnumerableStorage & { data: Map<string, string> } => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get length() {
      return data.size;
    },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
};

const old = {
  'blanko.tempo.v1': 'schnell',
  'blanko.statistik.v1': '{"sessions":3,"namen":"Zöe ✓"}',
  'kniffel.staerke.v1': '{"rating":1412,"games":3}',
  'andere.seite.v1': 'nicht meins',
  'blanko.ohne-version': 'x',
};

describe('Datenumzug', () => {
  it('nimmt alle Einträge der Spiele mit und nichts sonst', () => {
    const code = exportData(memory(old), ['blanko', 'kniffel']);
    expect(code.startsWith('spieltisch1:')).toBe(true);
    const target = memory();
    expect(importData(code, target, ['blanko', 'kniffel'])).toEqual({ ok: true, count: 3 });
    expect(Object.fromEntries(target.data)).toEqual({
      'blanko.tempo.v1': 'schnell',
      'blanko.statistik.v1': '{"sessions":3,"namen":"Zöe ✓"}',
      'kniffel.staerke.v1': '{"rating":1412,"games":3}',
    });
  });

  it('exportiert je Spiel nur die eigenen Einträge', () => {
    const target = memory();
    importData(exportData(memory(old), ['blanko']), target, ['blanko', 'kniffel']);
    expect([...target.data.keys()].sort()).toEqual(['blanko.statistik.v1', 'blanko.tempo.v1']);
  });

  it('ersetzt bestehende Einträge und verträgt Leerraum um den Code', () => {
    const target = memory({ 'blanko.tempo.v1': 'ruhig' });
    const code = exportData(memory({ 'blanko.tempo.v1': 'schnell' }), ['blanko']);
    importData(`  ${code}\n`, target, ['blanko']);
    expect(target.data.get('blanko.tempo.v1')).toBe('schnell');
  });

  it.each([
    ['Unsinn', 'Das ist kein Code'],
    ['spieltisch1:%%%', 'unvollständig'],
    [`spieltisch1:${Buffer.from('{"v":2,"items":{}}').toString('base64')}`, 'anderen Version'],
    [
      `spieltisch1:${Buffer.from('{"v":1,"items":{"evil.key.v1":"x"}}').toString('base64')}`,
      'unbekannte',
    ],
    [
      `spieltisch1:${Buffer.from('{"v":1,"items":{"blanko.x.v1":5}}').toString('base64')}`,
      'unbekannte',
    ],
    [`spieltisch1:${Buffer.from('{"v":1}').toString('base64')}`, 'keine Daten'],
  ])('lehnt „%s“ ab, ohne etwas zu schreiben', (code, reason) => {
    const target = memory();
    const result = importData(code, target, ['blanko']);
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.reason).toContain(reason);
    expect(target.data.size).toBe(0);
  });

  it('meldet einen gesperrten Speicher', () => {
    const locked = {
      getItem: () => null,
      removeItem: () => undefined,
      setItem: () => {
        throw new Error('voll');
      },
    };
    const code = exportData(memory({ 'blanko.tempo.v1': 'x' }), ['blanko']);
    expect(importData(code, locked, ['blanko'])).toEqual({
      ok: false,
      reason: 'Der Speicher ist gesperrt oder voll.',
    });
  });
});
