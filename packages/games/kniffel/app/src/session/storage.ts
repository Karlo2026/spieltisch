import { createStore, type Store } from '@spieltisch/core';

/** Schlüssel `kniffel.<name>.v1`; gesperrter oder kaputter Speicher führt nie zu einem Fehler. */
const store = createStore('kniffel', () => localStorage);

export const load: Store['load'] = (name, parse, fallback) => store.load(name, parse, fallback);

export const save: Store['save'] = (name, value) => {
  store.save(name, value);
};
