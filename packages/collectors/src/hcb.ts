// HCB: the ledger of each program's organization. Memos and users are never stored.
import { db, schema } from "@moneta/db";
import { and, eq, isNull, like, lt, notInArray, or, sql } from "drizzle-orm";
import { request } from "./http.ts";
import { unchanged, type Figures } from "./reread.ts";
import { lineType, moved, moves, type HcbTransfer } from "./transfers.ts";
import { insertAll, normalise, saveMeta } from "./util.ts";

const API = "https://hcb.hackclub.com/api/v3";
// HCB allows 1,000 requests in 5 minutes from one address. This keeps under 900.
const GAP = 350;
// Names of people and tags are never stored, so they are not asked for either. It also makes the
// answers smaller and quicker for HCB to build.
const HIDE = "hide=user,tag";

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

interface Txn {
  id: string;
  amount_cents: number;
  date: string;
  type: string;
  pending?: boolean;
  receipts?: { count?: number; missing?: boolean };
  transfer?: { id: string } | null;
}

// A line added while we page through pushes one from the last page onto the next, so rows are kept by id.
async function pages<T extends { id: string }>(path: string): Promise<T[]> {
  const rows = new Map<string, T>();
  for (let page = 1; ; page++) {
    const url = `${API}${path}?per_page=100&page=${page}&${HIDE}`;
    const got = await request(url, GAP, async (r) => ({
      rows: (await r.json()) as T[],
      last: page >= Number(r.headers.get("x-total-pages") ?? 1),
    }));
    for (const row of got.rows) rows.set(row.id, row);
    if (got.last) return [...rows.values()];
  }
}

const transfersOf = async (orgId: string) => (await pages<HcbTransfer>(`/organizations/${orgId}/transfers`)).filter(moved);

/** "YSWS - Boba Drops" or "ysws-boba-drops" becomes "bobadrops". */
const bare = (text: string) => normalise(text.replace(/ysws/gi, " "));

type StoredTransfer = typeof schema.hcbTransfers.$inferInsert;
const stored = (toOrg: string, t: HcbTransfer): StoredTransfer => ({
  id: t.id,
  fromOrg: t.source_organization?.id ?? null,
  toOrg,
  date: t.date.slice(0, 10),
  cents: Math.abs(t.amount_cents),
});

const figures = (org: Org): Figures => [
  org.balances?.balance_cents ?? null,
  org.balances?.total_raised ?? null,
  org.balances?.fee_balance_cents ?? null,
  org.balances?.incoming_balance_cents ?? null,
];

/** An organization's row, as the list of organizations describes it. */
function orgRow(org: Org, programId: number, read: NonNullable<schema.OrgInfo["read"]>) {
  const [balanceCents, raisedCents, feeBalanceCents, incomingCents] = figures(org);
  const info: schema.OrgInfo = {
    category: org.category,
    createdAt: org.created_at?.slice(0, 10) ?? null,
    feeBalanceCents,
    incomingCents,
    frozen: org.financially_frozen ?? false,
    website: org.website && /^https?:\/\//.test(org.website) ? org.website : null,
    donationLink: org.donation_link ?? null,
    read,
  };
  return { id: org.id, slug: org.slug, name: org.name, programId, balanceCents, raisedCents, info };
}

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
  // Nothing matched means something is wrong at one end, so what we have stays.
  if (matches.size === 0) throw new Error(`none of ${orgs.length} organizations matched a program`);

  // An organization whose money has not moved keeps what is stored. HCB_FULL=1 reads them all.
  const before = new Map((await db().select().from(schema.hcbOrgs)).map((o) => [o.id, o]));
  const kept: { programId: number; org: Org }[] = [];
  const ledgers: { programId: number; org: Org; txns: Txn[]; received: HcbTransfer[] }[] = [];
  let failed = 0;
  for (const [programId, org] of matches) {
    if (!process.env.HCB_FULL && unchanged(before.get(org.id), programId, figures(org))) {
      kept.push({ programId, org });
      continue;
    }
    try {
      const txns = await pages<Txn>(`/organizations/${org.id}/transactions`);
      // Only an organization with transfers on its ledger has a transfer list worth reading.
      const received = txns.some((t) => t.type === "transfer") ? await transfersOf(org.id) : [];
      ledgers.push({ programId, org, txns, received });
    } catch (error) {
      // One organization failing should not throw away the whole run. Its old rows stay.
      failed += 1;
      console.error(`  hcb: could not read ${org.slug}: ${String(error)}`);
    }
    const done = ledgers.length + failed;
    if (done % 40 === 0) console.log(`  hcb: ${done}/${matches.size} organizations`);
  }
  if (failed && ledgers.length === 0 && kept.length === 0) throw new Error("no organization could be read");

  // Where money sent out went is only on the receiver's list. Programs are read already; the Hack
  // Club funds that several of them deal with are read when something is still unaccounted for.
  const programOrgs = new Set([...matches.values()].map((org) => org.id));
  const arrived = new Map(ledgers.flatMap(({ org, received }) => received.map((t) => [t.id, stored(org.id, t)] as const)));
  const known = new Map((await db().select().from(schema.hcbTransfers)).map((t) => [t.id, t]));
  const sentElsewhere = ledgers.flatMap(({ org, txns }) =>
    txns.flatMap((t) =>
      !t.pending && t.type === "transfer" && t.amount_cents < 0 && t.transfer && !arrived.has(t.transfer.id) && !known.get(t.transfer.id)?.toOrg
        ? [{ id: t.transfer.id, fromOrg: org.id, toOrg: null, date: t.date, cents: -t.amount_cents }]
        : [],
    ),
  );
  const orgById = new Map(orgs.map((o) => [o.id, o]));
  /** A fund several programs deal with, so naming it says nothing about one person. */
  const shared = (id: string, dealings: Map<string, Set<string>>) => {
    const org = orgById.get(id);
    return org?.category === "hack_club_hq" && (dealings.get(id)?.size ?? 0) >= 3 && !/budget|stipend|fellow|personal/i.test(org.name);
  };
  const funded = new Map<string, Set<string>>();
  for (const t of [...known.values(), ...arrived.values()]) {
    if (t.fromOrg && t.toOrg && programOrgs.has(t.toOrg)) (funded.get(t.fromOrg) ?? funded.set(t.fromOrg, new Set()).get(t.fromOrg)!).add(t.toOrg);
  }
  const fundTransfers: StoredTransfer[] = [];
  // Only for sent money not looked for before: the funds' lists are long.
  if (sentElsewhere.some((t) => !known.has(t.id))) {
    for (const id of funded.keys()) {
      if (programOrgs.has(id) || !shared(id, funded)) continue;
      try {
        const received = await transfersOf(id);
        // Only what a program sent is kept.
        fundTransfers.push(...received.filter((t) => programOrgs.has(t.source_organization?.id ?? "")).map((t) => stored(id, t)));
      } catch (error) {
        console.error(`  hcb: no transfer list for ${orgById.get(id)?.slug}: ${String(error)}`);
      }
    }
  }

  const programName = new Map(programs.map((p) => [p.id, p.name]));
  const programByOrg = new Map([...matches].map(([programId, org]) => [org.id, programId]));

  let lines = 0;
  await db().transaction(async (tx) => {
    const t = schema.hcbTransfers;
    // Organizations no longer matched go, with their lines.
    await tx.delete(schema.hcbOrgs).where(notInArray(schema.hcbOrgs.id, [...programOrgs]));
    await tx.delete(schema.sources).where(like(schema.sources.url, `${API}%`));
    // The rows being replaced go first, so a slug that moved between organizations is free again.
    for (const { org } of ledgers) await tx.delete(schema.hcbOrgs).where(eq(schema.hcbOrgs.id, org.id));
    for (const { programId, org } of kept) {
      await tx
        .update(schema.hcbOrgs)
        .set(orgRow(org, programId, before.get(org.id)!.info!.read!))
        .where(eq(schema.hcbOrgs.id, org.id));
    }
    for (const { programId, org, txns, received } of ledgers) {
      // What was stored about this organization is replaced by what was just read.
      await tx.delete(t).where(or(eq(t.toOrg, org.id), and(eq(t.fromOrg, org.id), isNull(t.toOrg))));
      const pending = txns.filter((row) => row.pending).length;
      await tx.insert(schema.hcbOrgs).values(orgRow(org, programId, { at: new Date().toISOString(), pending }));
      const sources = new Map(received.map((r) => [r.id, r.source_organization?.id ?? null]));
      const rows = txns
        .filter((row) => !row.pending)
        .map((row) => ({
          id: row.id,
          orgId: org.id,
          date: row.date,
          amountCents: row.amount_cents,
          type: lineType(org.id, row, sources),
          transferId: row.transfer?.id ?? null,
          programId,
          matchMethod: "org name",
          receipts: row.receipts?.count ?? null,
          receiptMissing: row.receipts?.missing ?? null,
        }));
      await insertAll(rows, (batch) => tx.insert(schema.transactions).values(batch).onConflictDoNothing());
    }
    // Money set aside inside one organization is already told by its ledger lines, so only money
    // that moved between two is kept. Most transfers on HCB are the first kind.
    const across = [...arrived.values(), ...fundTransfers].filter((row) => row.fromOrg !== row.toOrg);
    await insertAll(across, (batch) =>
      tx
        .insert(t)
        .values(batch)
        .onConflictDoUpdate({
          target: t.id,
          set: { fromOrg: sql`excluded.from_org`, toOrg: sql`excluded.to_org`, date: sql`excluded.date`, cents: sql`excluded.cents` },
        }),
    );
    // Sent money whose receiver is not known is noted too, so the funds are not read again for it.
    await insertAll(sentElsewhere, (batch) => tx.insert(t).values(batch).onConflictDoNothing());

    // Money moved between organizations, worked out again from everything stored.
    const everything = new Map((await tx.select().from(t)).map((row) => [row.id, row]));
    const sent = await tx
      .select({
        orgId: schema.transactions.orgId,
        date: schema.transactions.date,
        amountCents: schema.transactions.amountCents,
        transferId: schema.transactions.transferId,
      })
      .from(schema.transactions)
      .where(and(eq(schema.transactions.type, "transfer"), lt(schema.transactions.amountCents, 0)));
    const between = moves(programOrgs, everything, sent);

    // Who is on the other side. Only programs and funds that several programs deal with are named,
    // so a budget kept for one person is never shown.
    const dealings = new Map<string, Set<string>>();
    for (const m of between) {
      if (m.other) (dealings.get(m.other) ?? dealings.set(m.other, new Set()).get(m.other)!).add(m.orgId);
    }
    const nameOf = (id: string | null) => {
      const programId = id ? programByOrg.get(id) : undefined;
      if (programId !== undefined) return { other: programName.get(programId)!, otherProgramId: programId };
      return { other: id && shared(id, dealings) ? orgById.get(id)!.name : "Other organizations", otherProgramId: null };
    };
    const months = new Map<string, typeof schema.orgTransfers.$inferInsert>();
    for (const m of between) {
      const programId = programByOrg.get(m.orgId)!;
      const { other, otherProgramId } = nameOf(m.other);
      const key = `${programId}|${m.month}|${m.direction}|${other}`;
      const row = months.get(key) ?? { programId, month: m.month, direction: m.direction, other, otherProgramId, cents: 0, lines: 0 };
      row.cents += m.cents;
      row.lines += 1;
      months.set(key, row);
    }
    await tx.delete(schema.orgTransfers);
    await insertAll([...months.values()], (batch) => tx.insert(schema.orgTransfers).values(batch));

    // Today's balances. Reading twice in a day keeps the later one.
    const today = new Date().toISOString().slice(0, 10);
    const balances = [...programOrgs].flatMap((id) => {
      const balanceCents = orgById.get(id)!.balances?.balance_cents;
      return balanceCents === undefined ? [] : [{ orgId: id, date: today, balanceCents }];
    });
    const b = schema.hcbBalances;
    await insertAll(balances, (batch) =>
      tx
        .insert(b)
        .values(batch)
        .onConflictDoUpdate({ target: [b.orgId, b.date], set: { balanceCents: sql`excluded.balance_cents` } }),
    );

    lines = await tx.$count(schema.transactions);
    await saveMeta(tx, "source:hcb", { url: `${API}/organizations`, rows: lines, organizations: matches.size, seen: orgs.length });
  });
  return `${ledgers.length} organizations read, ${kept.length} unchanged, ${lines} transactions (${orgs.length} organizations listed)${failed ? `, ${failed} could not be read` : ""}`;
}
