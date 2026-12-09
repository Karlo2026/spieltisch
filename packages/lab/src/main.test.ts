import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAB_GAMES } from './games.ts';

const main = join(import.meta.dirname, 'main.ts');
const lab = (...args: string[]) =>
  spawnSync(process.execPath, [main, ...args], { encoding: 'utf8' });

describe('Labor-Kommandozeile', () => {
  it('kennt Blanko und Kniffel', () => {
    expect(Object.keys(LAB_GAMES)).toEqual(['blanko', 'kniffel']);
  });

  it('zeigt ohne Angaben die Spiele', () => {
    const run = lab();
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('blanko, kniffel');
  });

  it('zeigt die Befehle eines Spiels', () => {
    expect(lab('blanko', '--help').stdout).toContain('tournament');
    expect(lab('kniffel', '--help').stdout).toContain('solve');
  });

  it('lehnt ein unbekanntes Spiel ab', () => {
    const run = lab('gibtsnicht');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('Spiele:');
  });
});
