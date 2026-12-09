import { pickRandom, type Bot } from './bot.ts';

/** Nullpunkt der Skala: wählt gleichverteilt unter allen erlaubten Aktionen. */
export const randomBot: Bot = {
  chooseAction: (_view, legal, rng) => pickRandom(legal, rng),
};
