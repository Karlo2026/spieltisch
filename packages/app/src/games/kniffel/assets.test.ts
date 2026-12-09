import { readFileSync } from 'node:fs';
import { botFromProfile, decodeTable, parseProfileFile } from '@kniffel/bots';
import { RULES } from '@kniffel/engine';
import { describe, expect, it } from 'vitest';

const read = (name: string) =>
  readFileSync(new URL(`../../../public/kniffel/${name}`, import.meta.url));

describe('ausgelieferte Dateien', () => {
  it('Profile und Tabelle sind lesbar und ergeben für jede Stufe einen Bot', () => {
    const table = decodeTable(new Uint8Array(read('optimal.bin')).buffer, RULES);
    const file = parseProfileFile(JSON.parse(read('profiles.json').toString()));
    expect(file.levels.map((l) => l.label)).toEqual(['Anfänger', 'Mittel', 'Stark', 'Meister']);
    for (const profile of file.ladder) expect(botFromProfile(profile, table)).toBeDefined();
    expect(() => parseProfileFile({ levels: [] })).toThrow('profiles.levels');
  });
});
