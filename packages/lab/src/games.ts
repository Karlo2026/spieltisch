import { runLab as blanko } from '@blanko/lab';
import { runLab as kniffel } from '@kniffel/lab';

/** Ein Spiel im Labor: seine Befehle. Für ein neues Spiel kommt hier eine Zeile dazu. */
export type RunLab = (argv: readonly string[], resultsDir: string) => Promise<void>;

export const LAB_GAMES: Readonly<Record<string, RunLab>> = { blanko, kniffel };
