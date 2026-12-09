import type { KeyValueStorage } from './store.ts';

// Browser und Node kennen diese Funktionen; die Pakete hier laden bewusst keine Umgebungstypen.
declare function btoa(data: string): string;
declare function atob(data: string): string;
declare class TextEncoder {
  encode(input: string): Uint8Array;
}
declare class TextDecoder {
  constructor(label: string, options: { fatal: boolean });
  decode(input: Uint8Array): string;
}

/** Speicher, den man durchsuchen kann; `localStorage` erfüllt das. */
export interface EnumerableStorage extends KeyValueStorage {
  readonly length: number;
  key(index: number): string | null;
}

const PREFIX = 'spieltisch1:';
/** Nur Schlüssel im Schema `<spiel>.<name>.v1`; alles andere nimmt der Import nicht an. */
const KEY = /^[a-z]+\.[a-z0-9-]+\.v1$/;
/** Größtes Paket, das der Import liest; die Daten eines Geräts sind weit kleiner. */
const MAX_CHARS = 2_000_000;

const toBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const fromBase64 = (code: string): string => {
  const binary = atob(code);
  return new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(binary, (char: string) => char.charCodeAt(0)),
  );
};

/**
 * Alle Einträge der Spiele (`blanko.*`, `kniffel.*`, …) als ein Text, den man kopieren und in der
 * neuen App einfügen kann. Die Werte bleiben unverändert, so wie sie gespeichert sind.
 */
export function exportData(storage: EnumerableStorage, games: readonly string[]): string {
  const items: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    const value = key === null ? null : storage.getItem(key);
    if (
      key !== null &&
      value !== null &&
      KEY.test(key) &&
      games.includes(key.split('.')[0] ?? '')
    ) {
      items[key] = value;
    }
  }
  return PREFIX + toBase64(JSON.stringify({ v: 1, items }));
}

export type ImportResult =
  { readonly ok: true; readonly count: number } | { readonly ok: false; readonly reason: string };

/** Schreibt die Einträge aus `code` in den Speicher. Bestehende Einträge werden ersetzt. */
export function importData(
  code: string,
  storage: KeyValueStorage,
  games: readonly string[],
): ImportResult {
  const text = code.trim();
  if (!text.startsWith(PREFIX) || text.length > MAX_CHARS) {
    return { ok: false, reason: 'Das ist kein Code aus der alten App.' };
  }
  let items: unknown;
  try {
    const parsed = JSON.parse(fromBase64(text.slice(PREFIX.length))) as {
      v?: unknown;
      items?: unknown;
    };
    if (parsed.v !== 1) return { ok: false, reason: 'Der Code ist von einer anderen Version.' };
    items = parsed.items;
  } catch {
    return { ok: false, reason: 'Der Code ist unvollständig. Bitte noch einmal kopieren.' };
  }
  if (typeof items !== 'object' || items === null) {
    return { ok: false, reason: 'Der Code enthält keine Daten.' };
  }
  const entries = Object.entries(items);
  const valid = entries.every(
    ([key, value]) =>
      KEY.test(key) && games.includes(key.split('.')[0] ?? '') && typeof value === 'string',
  );
  if (!valid) return { ok: false, reason: 'Der Code enthält unbekannte Einträge.' };
  try {
    for (const [key, value] of entries) storage.setItem(key, value as string);
  } catch {
    return { ok: false, reason: 'Der Speicher ist gesperrt oder voll.' };
  }
  return { ok: true, count: entries.length };
}
