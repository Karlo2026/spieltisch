import { at } from './list.ts';
import { placementPointsByPlace, type Rng } from '@spieltisch/core';
import { sheetTotals } from './sheet.ts';
import type { GameState, PlayerId } from './state.ts';

export interface GameScore {
  /** Endsumme je Spieler. */
  readonly totals: readonly number[];
  /** Spieler in Platzierungsreihenfolge, Platz 1 zuerst. */
  readonly ranking: readonly PlayerId[];
  /** Platz je Spieler, 1 ist der beste; bei geteiltem Platz gleich. */
  readonly places: readonly number[];
  /** Platzierungspunkte je Spieler; bei geteiltem Platz auch halbe. */
  readonly placementPoints: readonly number[];
}

/** Zufällige Reihenfolge der Spieler als Losentscheid. */
function drawLots(playerCount: number, rng: Rng): readonly number[] {
  const order = Array.from({ length: playerCount }, (_, i) => i);
  for (let i = playerCount - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    [order[i], order[j]] = [at(order, j), at(order, i)];
  }
  return order;
}

/** Wertet eine beendete Partie. `rng` braucht nur der Losentscheid. */
export function scoreGame(state: GameState, rng?: Rng): GameScore {
  if (state.phase.kind !== 'gameOver') {
    throw new Error('Die Partie läuft noch');
  }
  const totals = state.sheets.map((sheet) => sheetTotals(sheet, state.rules).total);

  let lots: readonly number[] | null = null;
  if (state.rules.ties === 'lot') {
    if (rng === undefined) {
      throw new Error('Der Losentscheid braucht einen Rng');
    }
    lots = drawLots(state.playerCount, rng);
  }
  // Vergleich: höhere Summe zuerst, beim Losen entscheidet bei Gleichstand das Los.
  const compare = (a: PlayerId, b: PlayerId): number =>
    at(totals, b) - at(totals, a) || (lots === null ? 0 : at(lots, a) - at(lots, b));

  const ranking = totals.map((_, player) => player).sort(compare);
  const byPlace = placementPointsByPlace(state.playerCount);
  const places = new Array<number>(state.playerCount).fill(0);
  const placementPoints = new Array<number>(state.playerCount).fill(0);
  ranking.forEach((player) => {
    const tied = ranking.filter((other) => compare(player, other) === 0);
    const first = ranking.findIndex((other) => compare(player, other) === 0);
    // Geteilte Plätze: die Punkte aller betroffenen Plätze werden gemittelt.
    const shared = byPlace.slice(first, first + tied.length).reduce((a, b) => a + b, 0);
    places[player] = first + 1;
    placementPoints[player] = shared / tied.length;
  });
  return { totals, ranking, places, placementPoints };
}
