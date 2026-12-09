import type { GameEvent } from '@kniffel/engine';
import type { Rng } from '@spieltisch/core';
import {
  CATEGORIES,
  KNIFFEL_POINTS,
  scoreGame,
  sheetTotals,
  startGame,
  type GameState,
  type PlayerId,
} from '@kniffel/engine';
import { add, type Tally } from './sim-tally.ts';

/** Spielt die Partie bis zum Ende und meldet jede Aktion an `observe`. */
export type PlayOut = (
  start: GameState,
  observe: (events: readonly GameEvent[], state: GameState) => void,
) => GameState;

/** Spielt eine Partie und zählt sie mit. `seats[platz]` ist der Index des Teilnehmers. */
export function playAndCount(
  tally: Tally,
  seats: readonly number[],
  playOut: PlayOut,
  starter: PlayerId,
  rng: Rng,
): void {
  const entrantOf = (player: PlayerId) => {
    const found = tally.entrants[seats[player] ?? -1];
    if (found === undefined) throw new Error(`Platz ${String(player)} ist nicht besetzt`);
    return found;
  };
  const turns = seats.map(() => 0);
  const totals = seats.map(() => 0);

  const start = startGame({ playerCount: seats.length, starter }, rng);
  const end = playOut(start, (events, state) => {
    for (const event of events) {
      if (event.type !== 'scored' && event.type !== 'struck') continue;
      const { player } = event;
      const entrant = entrantOf(player);
      const round = turns[player] ?? 0;
      const field = CATEGORIES.indexOf(event.category);
      const sheet = state.sheets[player];
      if (sheet === undefined) throw new Error('Zettel fehlt');
      const total = sheetTotals(sheet, state.rules).total;

      add(entrant.fieldByRound[round] ?? [], field, 1);
      add(entrant.fieldPoints, field, event.type === 'scored' ? event.points : 0);
      add(entrant.fieldStrikes, field, event.type === 'struck' ? 1 : 0);
      add(entrant.roundPoints, round, total - (totals[player] ?? 0));
      turns[player] = round + 1;
      totals[player] = total;
    }
  });

  const score = scoreGame(end, rng);
  const winners = score.places.filter((place) => place === 1).length;
  tally.games++;
  end.sheets.forEach((sheet, player) => {
    const entrant = entrantOf(player);
    const total = score.totals[player] ?? 0;
    const placement = score.placementPoints[player] ?? 0;
    // Lücken auffüllen, damit das Histogramm eine dichte Liste bleibt.
    while (entrant.totals.length <= total) entrant.totals.push(0);
    add(entrant.totals, total, 1);
    entrant.games++;
    entrant.bonuses += sheetTotals(sheet, end.rules).upperBonus > 0 ? 1 : 0;
    entrant.kniffels += sheet.scores.kniffel === KNIFFEL_POINTS ? 1 : 0;
    entrant.wins += score.places[player] === 1 ? 1 / winners : 0;
    entrant.placementSum += placement;
    entrant.placementSquares += placement * placement;
  });

  // Paarweise Vergleiche zwischen verschiedenen Teilnehmern.
  seats.forEach((a, i) => {
    seats.forEach((b, j) => {
      const row = tally.pairWins[a];
      if (a === b || row === undefined) return;
      const own = score.places[i] ?? 0;
      const other = score.places[j] ?? 0;
      add(row, b, own < other ? 1 : own === other ? 0.5 : 0);
    });
  });
}
