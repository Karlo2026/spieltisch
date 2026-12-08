import type { BotProfile } from '@kniffel/bots';
import type { Action, GameState } from '@kniffel/engine';

export type BotMessage =
  | { readonly kind: 'table'; readonly buffer: ArrayBufferLike }
  | {
      readonly kind: 'choose';
      readonly id: number;
      readonly profile: BotProfile;
      readonly view: GameState;
      readonly seed: number;
    };

export type ChooseAction = (profile: BotProfile, view: GameState) => Promise<Action>;

/** Schmale Promise-Schnittstelle zum Bot-Worker; er bekommt zuerst die Tabelle. */
export function createBotClient(table: ArrayBufferLike): ChooseAction {
  const worker = new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' });
  const pending = new Map<number, (action: Action) => void>();
  let nextId = 1;
  worker.addEventListener('message', (event: MessageEvent<{ id: number; action: Action }>) => {
    pending.get(event.data.id)?.(event.data.action);
    pending.delete(event.data.id);
  });
  const send = (message: BotMessage): void => {
    worker.postMessage(message);
  };
  send({ kind: 'table', buffer: table });
  return (profile, view) => {
    const id = nextId++;
    return new Promise((resolve) => {
      pending.set(id, resolve);
      send({ kind: 'choose', id, profile, view, seed: Math.floor(Math.random() * 2 ** 31) });
    });
  };
}
