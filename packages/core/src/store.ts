/**
 * Speicher mit festem Schlüsselschema `<spiel>.<name>.v1`. Gesperrter oder kaputter Speicher
 * darf nie zu einem Fehler führen; das Spiel läuft dann ohne Gedächtnis weiter.
 */
export interface Store {
  /** Liefert `fallback`, wenn nichts da ist oder `parse` die Daten ablehnt (`null`). */
  load<T>(name: string, parse: (data: unknown) => T | null, fallback: T): T;
  /** `null` löscht den Eintrag. */
  save(name: string, value: unknown): void;
}

/** Das, was vom Browser-`Storage` gebraucht wird; `() => localStorage` passt. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** `storage` ist eine Funktion, weil schon der Zugriff auf `localStorage` werfen kann. */
export function createStore(game: string, storage: () => KeyValueStorage): Store {
  const key = (name: string): string => `${game}.${name}.v1`;
  return {
    load(name, parse, fallback) {
      try {
        const raw = storage().getItem(key(name));
        return raw === null ? fallback : (parse(JSON.parse(raw)) ?? fallback);
      } catch {
        return fallback;
      }
    },
    save(name, value) {
      try {
        if (value === null) storage().removeItem(key(name));
        else storage().setItem(key(name), JSON.stringify(value));
      } catch {
        // Privater Modus oder voller Speicher.
      }
    },
  };
}
