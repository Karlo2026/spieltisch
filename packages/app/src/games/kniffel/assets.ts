import { parseProfileFile, type ProfileFile } from '@kniffel/bots';

export interface Assets {
  readonly profiles: ProfileFile;
  /** Tabelle des OptimalBot für den Worker. */
  readonly table: ArrayBuffer;
}

async function get(path: string): Promise<Response> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} nicht ladbar (${String(response.status)})`);
  return response;
}

export async function loadAssets(): Promise<Assets> {
  const [profiles, table] = await Promise.all([
    get('./kniffel/profiles.json'),
    get('./kniffel/optimal.bin'),
  ]);
  return {
    profiles: parseProfileFile(await profiles.json()),
    table: await table.arrayBuffer(),
  };
}
