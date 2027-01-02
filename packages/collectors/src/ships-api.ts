// How the Ships API is read: the bulk export for the ships, and page by page if that fails.
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { getJson, request } from "./http.ts";

export const API = "https://ships.hackclub.com/api/v2";
// Without a key Ships allows 60 requests a minute. With your own (SHIPS_API_KEY) it allows 600.
const key = process.env.SHIPS_API_KEY;
export const GAP = key ? 120 : 1100;
const HEADERS: Record<string, string> = key ? { authorization: `Bearer ${key}` } : {};

export const shipsJson = <T>(path: string) => getJson<T>(`${API}${path}`, GAP, HEADERS);

/** The bulk export: one request for everything. */
async function fromExport<T>() {
  // Held in memory, never on disk. Reading it whole means a dropped connection starts over cleanly.
  const packed = await request(`${API}/exports/ships.ndjson.gz`, GAP, async (r) => Buffer.from(await r.arrayBuffer()), HEADERS);
  const records: T[] = [];
  const lines = createInterface({ input: Readable.from([packed]).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of lines) {
    if (line) records.push(JSON.parse(line) as T);
  }
  return records;
}

/** The same records, 100 at a time. About 750 requests, so only for when the export cannot be had. */
async function fromPages<T extends { id: string }>() {
  // A ship approved while we page pushes another onto the next page, so they are kept by id.
  const records = new Map<string, T>();
  let cursor: string | null = null;
  let page = 0;
  do {
    const body: { data: T[]; pagination: { next_cursor: string | null } } = await shipsJson(
      `/ships?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    );
    for (const ship of body.data) records.set(ship.id, ship);
    cursor = body.pagination.next_cursor;
    if (++page % 100 === 0) console.log(`  ships: ${records.size} read page by page`);
  } while (cursor);
  return [...records.values()];
}

export async function allShips<T extends { id: string }>(): Promise<{ records: T[]; from: string }> {
  try {
    return { records: await fromExport<T>(), from: `${API}/exports/ships.ndjson.gz` };
  } catch (error) {
    console.error(`  ships: the export could not be read (${error instanceof Error ? error.message : error}), reading page by page`);
    return { records: await fromPages<T>(), from: `${API}/ships` };
  }
}

/**
 * Stops an import that lost a large part of the ships, which is far more likely a fault upstream
 * than real removals. `SHIPS_ACCEPT_SMALLER=1` loads it anyway.
 */
export function checkSize(read: number, stored: number | undefined) {
  if (process.env.SHIPS_ACCEPT_SMALLER) return;
  if (stored !== undefined && read < stored * 0.9) {
    throw new Error(`Ships gave ${read} ships where ${stored} are stored, so nothing was changed. SHIPS_ACCEPT_SMALLER=1 loads it anyway.`);
  }
}
