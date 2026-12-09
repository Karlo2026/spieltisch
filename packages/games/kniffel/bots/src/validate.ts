/** Kleine Prüfhelfer für geladene JSON-Daten. Fehler nennen den Pfad zum fehlerhaften Feld. */
export class ValidationError extends Error {}

export function expectRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ValidationError(`${path}: Objekt erwartet`);
  }
  return value as Record<string, unknown>;
}

export function expectString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ValidationError(`${path}: nicht leerer Text erwartet`);
  }
  return value;
}

export function expectNumber(
  value: unknown,
  path: string,
  min = -Infinity,
  max = Infinity,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new ValidationError(`${path}: Zahl von ${String(min)} bis ${String(max)} erwartet`);
  }
  return value;
}

/** Liste, die jeden erlaubten Wert genau einmal enthält. */
export function expectPermutation<T>(value: unknown, path: string, allowed: readonly T[]): T[] {
  if (!Array.isArray(value) || value.length !== allowed.length) {
    throw new ValidationError(`${path}: Liste mit ${String(allowed.length)} Einträgen erwartet`);
  }
  return value.map((item, index) => {
    const found = allowed.find((a) => a === item);
    if (found === undefined || value.indexOf(item) !== index) {
      throw new ValidationError(`${path}[${String(index)}]: unbekannt oder doppelt`);
    }
    return found;
  });
}

/** Nur diese Felder sind erlaubt; alles Weitere gilt als unbekannt und wird abgelehnt. */
export function expectKeys(
  raw: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
): void {
  for (const key of Object.keys(raw)) {
    if (!allowed.includes(key)) throw new ValidationError(`${path}.${key}: unbekanntes Feld`);
  }
}
