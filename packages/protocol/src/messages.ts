/** Raumcodes ohne verwechselbare Zeichen: kein 0/O, kein 1/I/L. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;
export const MAX_NAME_LENGTH = 16;
/** Wer so lange nicht verbunden war, wird endgültig durch einen Bot ersetzt (in der Lobby entfernt). */
export const REPLACE_AFTER_MS = 5 * 60_000;
/** WebSocket-Schließcode: Der Server hat die Verbindung absichtlich beendet, nicht neu verbinden. */
export const CLOSE_NO_RETRY = 4000;

/**
 * Nachrichten vom Browser an den Server. Die Hülle (Räume, Plätze, Bots, Stufen) ist für alle
 * Spiele gleich. Was ein Zug oder eine Vorschau enthält, gehört dem Spiel: Der Server lässt
 * es vom Spielmodul prüfen, das Protokoll kennt nur `unknown`.
 */
export type ClientMessage =
  | { readonly type: 'create'; readonly game: string; readonly name: string }
  /** Fragt, welches Spiel in einem Raum läuft (für Einladungslinks). */
  | { readonly type: 'info'; readonly room: string }
  | { readonly type: 'join'; readonly room: string; readonly name: string }
  | { readonly type: 'resume'; readonly room: string; readonly token: string }
  | { readonly type: 'addBot' }
  | { readonly type: 'removeBot'; readonly seat: number }
  /** Den Raum endgültig verlassen: In der Lobby verschwindet der Platz, im Spiel übernimmt ein Bot. */
  | { readonly type: 'leave' }
  /** Nur der Gastgeber: einen anderen Menschen entfernen (Lobby) oder durch einen Bot ersetzen (Spiel). */
  | { readonly type: 'kick'; readonly seat: number }
  | { readonly type: 'setLevel'; readonly level: string }
  | { readonly type: 'start' }
  /** Nächste Runde oder Partie. */
  | { readonly type: 'next' }
  | { readonly type: 'action'; readonly action: unknown }
  /** Anzeige für die anderen (Kniffel: welche Würfel gehalten sind); kein Teil des Spiels. */
  | { readonly type: 'preview'; readonly data: unknown }
  | { readonly type: 'ping' };

export interface SeatInfo {
  readonly name: string;
  readonly bot: boolean;
  /** Nur für Menschen aussagekräftig; Bots sind immer verbunden. */
  readonly connected: boolean;
}

export interface LevelInfo {
  readonly level: string;
  readonly label: string;
}

/** Lobby vor dem Start, laufende Runde, gewertete Runde (wartet auf „weiter“). */
export type RoomPhase = 'lobby' | 'playing' | 'scored';

export interface LobbyMessage {
  readonly type: 'lobby';
  readonly game: string;
  /** Kleinste und größte Zahl von Plätzen, die das Spiel online erlaubt. */
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly seats: readonly SeatInfo[];
  readonly host: number;
  readonly level: string;
  readonly levels: readonly LevelInfo[];
  readonly phase: RoomPhase;
}

/**
 * Stand für genau einen Platz. `view`, `events` und `legal` sind die Nutzlast des Spiels: seine
 * Sicht, die öffentlichen Ereignisse der letzten Aktion und seine erlaubten Züge (leer, wenn
 * er nicht am Zug ist).
 */
export interface UpdateMessage {
  readonly type: 'update';
  readonly names: readonly string[];
  readonly totals: readonly number[];
  readonly round: number;
  readonly view: unknown;
  readonly events: readonly unknown[];
  readonly legal: readonly unknown[];
}

/** Nachrichten vom Server an den Browser. */
export type ServerMessage =
  | { readonly type: 'roomInfo'; readonly room: string; readonly game: string }
  | {
      readonly type: 'joined';
      readonly room: string;
      readonly game: string;
      readonly seat: number;
      readonly token: string;
    }
  | LobbyMessage
  | UpdateMessage
  | { readonly type: 'scored'; readonly score: unknown }
  | { readonly type: 'preview'; readonly seat: number; readonly data: unknown }
  | { readonly type: 'error'; readonly text: string };
