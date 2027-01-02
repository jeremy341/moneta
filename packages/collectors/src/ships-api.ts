// How the Ships API is read: the bulk export for the ships, and page by page if that fails.
import { createHash } from "node:crypto";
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

/** Shippers per month of one program, and what its ships looked like when Ships was asked. */
export interface Timeline {
  sig: string;
  at: string;
  months: Record<string, number>;
}

/** An unchanged program is asked again after this long, in case Ships counts its people differently. */
const REASK_AFTER = 7 * 24 * 60 * 60 * 1000;

/** Changes when a program gains, loses or re-dates a ship. */
export const signature = (ships: { id: string; approved_at: string | null }[]) =>
  createHash("sha1")
    .update(ships.map((s) => `${s.id} ${s.approved_at}`).sort().join("\n"))
    .digest("hex");

/**
 * Shippers per month for each program. Ships counts people by email, which only it has, so this is
 * one request a program. Programs whose ships have not changed keep the answer from last time.
 */
export async function shipperTimelines(
  programs: Map<string, { id: string; approved_at: string | null }[]>,
  stored: Record<string, Timeline>,
  ask = async (program: string) =>
    (await shipsJson<{ data: { period: string; shippers: number }[] }>(`/stats/timeseries?interval=month&program=${encodeURIComponent(program)}`)).data,
) {
  const timelines: Record<string, Timeline> = {};
  let asked = 0;
  for (const [id, ships] of programs) {
    const sig = signature(ships);
    const was = stored[id];
    if (was && was.sig === sig && Date.now() - Date.parse(was.at) < REASK_AFTER) {
      timelines[id] = was;
      continue;
    }
    try {
      const months = Object.fromEntries((await ask(id)).map((row) => [row.period.slice(0, 10), row.shippers]));
      timelines[id] = { sig, at: new Date().toISOString(), months };
    } catch (error) {
      // Last time's figures are better than losing the whole import. It is asked again next run.
      if (!was) throw error;
      timelines[id] = was;
      console.error(`  ships: kept the old timeline of ${id} (${error instanceof Error ? error.message : error})`);
    }
    if (++asked % 100 === 0) console.log(`  ships: ${asked} program timelines asked`);
  }
  return { timelines, asked };
}
