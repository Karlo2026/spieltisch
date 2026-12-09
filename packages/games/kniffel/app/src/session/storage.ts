/** Gesperrter oder kaputter Speicher darf nie zu einem Fehler führen. */
export function load<T>(name: string, parse: (data: unknown) => T | null, fallback: T): T {
  try {
    const raw = localStorage.getItem(`kniffel.${name}.v1`);
    return raw === null ? fallback : (parse(JSON.parse(raw)) ?? fallback);
  } catch {
    return fallback;
  }
}

/** `null` löscht den Eintrag. */
export function save(name: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(`kniffel.${name}.v1`);
    else localStorage.setItem(`kniffel.${name}.v1`, JSON.stringify(value));
  } catch {
    // Privater Modus oder voller Speicher: Das Spiel läuft ohne Gedächtnis weiter.
  }
}
