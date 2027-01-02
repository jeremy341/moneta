// HCB: the ledger of each program's organization. Memos and users are never stored.
import { db, schema } from "@moneta/db";
import { like } from "drizzle-orm";
import { request } from "./http.ts";
import { insertAll, normalise, saveMeta } from "./util.ts";

const API = "https://hcb.hackclub.com/api/v3";
// HCB allows 1,000 requests in 5 minutes from one address. This keeps under 900.
const GAP = 350;

interface Org {
  id: string;
  slug: string;
  name: string;
  category: string | null;
  balances?: { balance_cents?: number; total_raised?: number; fee_balance_cents?: number; incoming_balance_cents?: number };
  created_at?: string;
  financially_frozen?: boolean;
  website?: string | null;
  donation_link?: string | null;
}

interface Transfer {
  id: string;
  amount_cents: number;
  date: string;
  status?: string;
  organization?: { id: string } | null;
  source_organization?: { id: string } | null;
}

interface Txn {
  id: string;
  amount_cents: number;
  date: string;
  type: string;
  pending?: boolean;
  receipts?: { count?: number; missing?: boolean };
}

// A line added while we page through pushes one from the last page onto the next, so rows are kept by id.
async function pages<T extends { id: string }>(path: string): Promise<T[]> {
  const rows = new Map<string, T>();
  for (let page = 1; ; page++) {
    const url = `${API}${path}?per_page=100&page=${page}`;
    const got = await request(url, GAP, async (r) => ({
      rows: (await r.json()) as T[],
      last: page >= Number(r.headers.get("x-total-pages") ?? 1),
    }));
    for (const row of got.rows) rows.set(row.id, row);
    if (got.last) return [...rows.values()];
  }
}

/** "YSWS - Boba Drops" or "ysws-boba-drops" becomes "bobadrops". */
const bare = (text: string) => normalise(text.replace(/ysws/gi, " "));

export async function importHcb() {
  const orgs = await pages<Org>("/organizations");
  const programs = await db().select({ id: schema.programs.id, slug: schema.programs.slug, name: schema.programs.name }).from(schema.programs);
  const byName = new Map<string, number>();
  for (const p of programs) {
    byName.set(normalise(p.slug), p.id);
    byName.set(normalise(p.name), p.id);
  }

  // A program's org is the one named "YSWS - <program>". Failing that, an HQ org with exactly its name.
  const matches = new Map<number, Org>();
  for (const org of orgs) {
    if (!/ysws/i.test(`${org.name} ${org.slug}`)) continue;
    const id = byName.get(bare(org.name)) ?? byName.get(bare(org.slug));
    if (id !== undefined && !matches.has(id)) matches.set(id, org);
  }
  for (const org of orgs) {
    if (org.category !== "hack_club_hq") continue;
    const id = byName.get(normalise(org.name));
    if (id !== undefined && !matches.has(id)) matches.set(id, org);
  }

  const ledgers: { programId: number; org: Org; txns: Txn[]; transfers: Transfer[] }[] = [];
  for (const [programId, org] of matches) {
    const txns = (await pages<Txn>(`/organizations/${org.id}/transactions`)).filter((t) => !t.pending);
    const moved = txns.some((t) => t.type === "transfer");
    // One organization's transfer list failing should not throw away the whole run.
    const transfers = moved
      ? await pages<Transfer>(`/organizations/${org.id}/transfers`).catch((error) => {
          console.error(`  hcb: no transfer list for ${org.slug}: ${String(error)}`);
          return [];
        })
      : [];
    ledgers.push({ programId, org, txns, transfers });
    if (ledgers.length % 40 === 0) console.log(`  hcb: ${ledgers.length}/${matches.size} organizations`);
  }

  // Who is on the other side of a transfer. Only programs and funds that several programs deal
  // with are named, so a budget kept for one person is never shown.
  const programName = new Map(programs.map((p) => [p.id, p.name]));
  const programByOrg = new Map([...matches].map(([programId, org]) => [org.id, programId]));
  const orgById = new Map(orgs.map((o) => [o.id, o]));
  const sides = (own: string, t: Transfer) => {
    const from = t.source_organization?.id;
    const to = t.organization?.id;
    // Moves inside one organization, such as setting money aside for a card grant, are not transfers.
    if (from === to || t.status === "rejected") return null;
    if (to === own) return { direction: "in" as const, other: from };
    if (from === own) return { direction: "out" as const, other: to };
    return null;
  };
  const dealsWith = new Map<string, Set<string>>();
  for (const { org, transfers } of ledgers) {
    for (const t of transfers) {
      const other = sides(org.id, t)?.other;
      if (other) (dealsWith.get(other) ?? dealsWith.set(other, new Set()).get(other)!).add(org.id);
    }
  }
  const nameOf = (id: string | undefined) => {
    const programId = id ? programByOrg.get(id) : undefined;
    if (programId !== undefined) return { other: programName.get(programId)!, otherProgramId: programId };
    const org = id ? orgById.get(id) : undefined;
    const shared =
      org?.category === "hack_club_hq" && (dealsWith.get(org.id)?.size ?? 0) >= 3 && !/budget|stipend|fellow|personal/i.test(org.name);
    return { other: shared ? org.name : "Other organizations", otherProgramId: null };
  };

  let lines = 0;
  await db().transaction(async (tx) => {
    await tx.delete(schema.orgTransfers);
    await tx.delete(schema.transactions);
    await tx.delete(schema.hcbOrgs);
    await tx.delete(schema.sources).where(like(schema.sources.url, `${API}%`));
    const seen = new Set<string>();
    for (const { programId, org, txns, transfers } of ledgers) {
      await tx.insert(schema.hcbOrgs).values({
        id: org.id,
        slug: org.slug,
        name: org.name,
        programId,
        balanceCents: org.balances?.balance_cents ?? null,
        raisedCents: org.balances?.total_raised ?? null,
        info: {
          category: org.category,
          createdAt: org.created_at?.slice(0, 10) ?? null,
          feeBalanceCents: org.balances?.fee_balance_cents ?? null,
          incomingCents: org.balances?.incoming_balance_cents ?? null,
          frozen: org.financially_frozen ?? false,
          website: org.website && /^https?:\/\//.test(org.website) ? org.website : null,
          donationLink: org.donation_link ?? null,
        },
      });
      const rows = txns
        .filter((t) => !seen.has(t.id))
        .map((t) => {
          seen.add(t.id);
          return {
            id: t.id,
            orgId: org.id,
            date: t.date,
            amountCents: t.amount_cents,
            type: t.type,
            programId,
            matchMethod: "org name",
            receipts: t.receipts?.count ?? null,
            receiptMissing: t.receipts?.missing ?? null,
          };
        });
      lines += rows.length;
      await insertAll(rows, (batch) => tx.insert(schema.transactions).values(batch));

      const moved = new Map<string, typeof schema.orgTransfers.$inferInsert>();
      for (const t of transfers) {
        const side = sides(org.id, t);
        if (!side) continue;
        const month = `${t.date.slice(0, 7)}-01`;
        const { other, otherProgramId } = nameOf(side.other);
        const key = `${month}|${side.direction}|${other}`;
        const row = moved.get(key) ?? { programId, month, direction: side.direction, other, otherProgramId, cents: 0, lines: 0 };
        row.cents += Math.abs(t.amount_cents);
        row.lines += 1;
        moved.set(key, row);
      }
      await insertAll([...moved.values()], (batch) => tx.insert(schema.orgTransfers).values(batch));
    }
    await saveMeta(tx, "source:hcb", { url: `${API}/organizations`, rows: lines, organizations: ledgers.length, seen: orgs.length });
  });
  return `${ledgers.length} organizations, ${lines} transactions (${orgs.length} organizations read)`;
}
