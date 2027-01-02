import { schema } from "@moneta/db";
import type { db } from "@moneta/db";

export type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

/** "Out to C" and "out-to-c" both become "outtoc". */
export const normalise = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "");

export const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Inserts in batches, because one statement cannot take more than 65535 values. */
export async function insertAll<T>(rows: T[], insert: (batch: T[]) => PromiseLike<unknown>, size = 2000) {
  for (let at = 0; at < rows.length; at += size) await insert(rows.slice(at, at + size));
}

/** Records when a source was read. The status page shows this. */
export async function saveMeta(tx: Tx, key: string, value: unknown) {
  await tx
    .insert(schema.meta)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.meta.key, set: { value, updatedAt: new Date() } });
}

export async function newSource(tx: Tx, url: string, label: "actual" | "published" | "estimate" = "published") {
  const [row] = await tx.insert(schema.sources).values({ url, label }).returning({ id: schema.sources.id });
  return row!.id;
}
