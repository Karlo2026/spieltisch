// Web Worker: Die Bots rechnen hier, damit die Oberfläche flüssig bleibt.
import { botFromProfile, decodeTable, type Bot, type ValueTable } from '@kniffel/bots';
import { createRng } from '@spieltisch/core';
import { legalActions, RULES } from '@kniffel/engine';
import type { BotMessage } from './bot-client.ts';

let table: ValueTable | null = null;
const bots = new Map<string, Bot>();

addEventListener('message', (event: MessageEvent<BotMessage>) => {
  const message = event.data;
  if (message.kind === 'table') {
    table = decodeTable(message.buffer, RULES);
    return;
  }
  const { id, profile, view, seed } = message;
  const bot = bots.get(profile.id) ?? botFromProfile(profile, table);
  bots.set(profile.id, bot);
  postMessage({ id, action: bot.chooseAction(view, legalActions(view), createRng(seed)) });
});
