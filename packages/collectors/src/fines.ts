// Fines charged to programs. The memo is read by the Ships API, not stored here.
import { db, schema } from "@moneta/db";
import { getJson } from "./http.ts";
import { insertAll, saveMeta } from "./util.ts";

const API = "https://ships.hackclub.com/api/v2/fines";

interface Page {
  data: { id: string; amount_cents: number; date: string; program: { id: string } | null }[];
  pagination: { next_cursor: string | null; has_more: boolean };
}

export async function importFines() {
  const all: Page["data"] = [];
  let cursor: string | null = null;
  do {
    const page: Page = await getJson<Page>(`${API}?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, 1100);
    all.push(...page.data);
    cursor = page.pagination.has_more ? page.pagination.next_cursor : null;
  } while (cursor);

  await db().transaction(async (tx) => {
    const programs = await tx.select({ id: schema.programs.id, shipsId: schema.programs.shipsId }).from(schema.programs);
    const ids = new Map(programs.map((p) => [p.shipsId, p.id]));
    await tx.delete(schema.fines);
    await insertAll(
      all.map((fine) => ({
        id: fine.id,
        programId: (fine.program && ids.get(fine.program.id)) ?? null,
        date: fine.date,
        amountCents: fine.amount_cents,
      })),
      (rows) => tx.insert(schema.fines).values(rows),
    );
    await saveMeta(tx, "source:fines", { url: API, rows: all.length });
  });
  return `${all.length} ledger lines`;
}
