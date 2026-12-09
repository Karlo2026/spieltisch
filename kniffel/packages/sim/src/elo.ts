const ELO_SCALE = 400;
const ELO_MEAN = 1500;
/** Virtuelle halbe Siege je Paarung halten Wertungen endlich, auch wenn jemand nie verliert. */
const PRIOR_WINS = 0.5;
const MAX_ITERATIONS = 10_000;
const TOLERANCE = 1e-10;

/**
 * Elo-Wertung als Bradley-Terry-Schätzung (MM-Verfahren nach Hunter 2004), wie in Blanko.
 * Sie hängt nicht von der Reihenfolge der Partien ab. 400 Punkte Abstand ≙ 10:1 im Zweikampf.
 */
export function fitElo(wins: readonly (readonly number[])[]): number[] {
  const n = wins.length;
  const w = (a: number, b: number): number => (a === b ? 0 : (wins[a]?.[b] ?? 0) + PRIOR_WINS);
  let strength = new Array<number>(n).fill(1);
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    const next = strength.map((own, a) => {
      let totalWins = 0;
      let denominator = 0;
      for (let b = 0; b < n; b++) {
        if (a === b) continue;
        totalWins += w(a, b);
        denominator += (w(a, b) + w(b, a)) / (own + (strength[b] ?? 1));
      }
      return totalWins / denominator;
    });
    const logMean = next.reduce((sum, s) => sum + Math.log(s), 0) / n;
    const normalized = next.map((s) => s / Math.exp(logMean));
    const change = Math.max(...normalized.map((s, i) => Math.abs(s - (strength[i] ?? 1))));
    strength = normalized;
    if (change < TOLERANCE) break;
  }
  return strength.map((s) => ELO_MEAN + ELO_SCALE * Math.log10(s));
}
