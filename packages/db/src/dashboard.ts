// Queries behind the dashboard pages. Totals only: nothing here is about individual people.
import { and, asc, desc, eq, gt, ilike, isNotNull, lt, sql } from "drizzle-orm";
import { db } from "./client.ts";
import { budgetCents } from "./money.ts";
import { activityDaily, events, programs, rates, shopItems, transactions } from "./schema.ts";

const sum = (column: unknown) => sql<number>`coalesce(sum(${column}), 0)`.mapWith(Number);
const moneyIn = sql<number>`coalesce(sum(${transactions.amountCents}) filter (where ${transactions.amountCents} > 0), 0)`.mapWith(
  Number,
);
const moneyOut = sql<number>`coalesce(-sum(${transactions.amountCents}) filter (where ${transactions.amountCents} < 0), 0)`.mapWith(
  Number,
);

export interface ProgramRow {
  slug: string;
  name: string;
  status: string | null;
  category: string | null;
  sample: boolean;
  tracker: string | null;
  startsAt: string | null;
  endsAt: string | null;
  /** Latest day we have activity for. */
  lastActivity: string | null;
  ships: number | null;
  hours: number | null;
  rateCents: number | null;
  budgetCents: number | null;
  spendCents: number | null;
  costPerHourCents: number | null;
  costPerShipCents: number | null;
}

/** One row of totals per program. A value is null when we do not have it. */
export async function programRows(search = ""): Promise<ProgramRow[]> {
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  const [list, activity, latestRates, spend] = await Promise.all([
    db()
      .select()
      .from(programs)
      .where(search ? ilike(programs.name, pattern) : undefined)
      .orderBy(asc(programs.name)),
    db()
      .select({
        id: activityDaily.programId,
        ships: sum(activityDaily.ships),
        hours: sum(activityDaily.hours),
        last: sql<string>`max(${activityDaily.date})::text`,
      })
      .from(activityDaily)
      .groupBy(activityDaily.programId),
    db()
      .selectDistinctOn([rates.programId], { id: rates.programId, cents: rates.centsPerHour })
      .from(rates)
      .where(eq(rates.kind, "base"))
      .orderBy(rates.programId, desc(rates.validFrom)),
    db()
      .select({ id: transactions.programId, out: moneyOut })
      .from(transactions)
      .where(isNotNull(transactions.programId))
      .groupBy(transactions.programId),
  ]);

  return list.map((p) => {
    const a = activity.find((row) => row.id === p.id);
    const out = spend.find((row) => row.id === p.id)?.out ?? null;
    const hours = a?.hours ?? null;
    return {
      slug: p.slug,
      name: p.name,
      status: p.status,
      category: p.category,
      sample: p.sample,
      tracker: p.tracker,
      startsAt: p.startsAt,
      endsAt: p.endsAt,
      lastActivity: a?.last ?? null,
      ships: a?.ships ?? null,
      hours,
      rateCents: latestRates.find((row) => row.id === p.id)?.cents ?? null,
      budgetCents: hours === null ? null : budgetCents(hours),
      spendCents: out,
      costPerHourCents: out !== null && hours ? Math.round(out / hours) : null,
      costPerShipCents: out !== null && a?.ships ? Math.round(out / a.ships) : null,
    };
  });
}

const WEEK = 7 * 86_400_000;

/** Adds the quiet weeks, so a chart shows zero there instead of a line across the gap. */
function everyWeek<T extends { week: string }>(rows: T[], empty: Omit<T, "week">): T[] {
  if (rows.length === 0) return rows;
  const byWeek = new Map(rows.map((row) => [row.week, row]));
  const end = Date.parse(rows.at(-1)!.week);
  const filled: T[] = [];
  for (let at = Date.parse(rows[0]!.week); at <= end; at += WEEK) {
    const week = new Date(at).toISOString().slice(0, 10);
    filled.push(byWeek.get(week) ?? ({ ...empty, week } as T));
  }
  return filled;
}

/** Ships, hours and shippers per week, for one program or for all of them. */
export async function weeklyActivity(programId?: number) {
  const week = sql<string>`date_trunc('week', ${activityDaily.date})::date::text`;
  const rows = await db()
    .select({
      week,
      ships: sum(activityDaily.ships),
      hours: sum(activityDaily.hours),
      shippers: sum(activityDaily.shippers),
    })
    .from(activityDaily)
    .where(programId === undefined ? undefined : eq(activityDaily.programId, programId))
    .groupBy(week)
    .orderBy(week);
  return everyWeek(rows, { ships: 0, hours: 0, shippers: 0 });
}

const matched = (programId?: number) =>
  programId === undefined ? isNotNull(transactions.programId) : eq(transactions.programId, programId);

/** Money in and out of matched transactions per week, with the running difference. */
export async function weeklyMoney(programId?: number) {
  const week = sql<string>`date_trunc('week', ${transactions.date})::date::text`;
  const rows = await db()
    .select({ week, in: moneyIn, out: moneyOut })
    .from(transactions)
    .where(matched(programId))
    .groupBy(week)
    .orderBy(week);
  let net = 0;
  return everyWeek(rows, { in: 0, out: 0 }).map((row) => ({ ...row, net: (net += row.in - row.out) }));
}

/** Where matched money came from and what it went to, by category. */
export function moneyByType(programId?: number) {
  return db()
    .select({ type: transactions.type, in: moneyIn, out: moneyOut })
    .from(transactions)
    .where(matched(programId))
    .groupBy(transactions.type)
    .orderBy(transactions.type);
}

export function recentTransactions(programId: number, limit = 50) {
  return db()
    .select({
      id: transactions.id,
      date: transactions.date,
      type: transactions.type,
      amountCents: transactions.amountCents,
    })
    .from(transactions)
    .where(eq(transactions.programId, programId))
    .orderBy(desc(transactions.date), asc(transactions.id))
    .limit(limit);
}

export function rateHistory(programId: number) {
  return db()
    .select({ centsPerHour: rates.centsPerHour, validFrom: rates.validFrom })
    .from(rates)
    .where(and(eq(rates.programId, programId), eq(rates.kind, "base")))
    .orderBy(asc(rates.validFrom));
}

export function shop(programId: number) {
  return db()
    .select({ name: shopItems.name, price: shopItems.price, currency: shopItems.currency })
    .from(shopItems)
    .where(eq(shopItems.programId, programId))
    .orderBy(asc(shopItems.price));
}

export function programEvents(programId?: number) {
  return db()
    .select({ title: events.title, startsAt: events.startsAt, program: programs.name, slug: programs.slug })
    .from(events)
    .leftJoin(programs, eq(programs.id, events.programId))
    .where(programId === undefined ? undefined : eq(events.programId, programId))
    .orderBy(desc(events.startsAt));
}

export interface FeedFilter {
  direction?: "in" | "out";
  type?: string;
  /** Program slug. */
  program?: string;
}

const feedWhere = ({ direction, type, program }: FeedFilter) =>
  and(
    direction === "in" ? gt(transactions.amountCents, 0) : undefined,
    direction === "out" ? lt(transactions.amountCents, 0) : undefined,
    type ? eq(transactions.type, type) : undefined,
    program ? eq(programs.slug, program) : undefined,
  );

/** Transactions of all programs, newest first. Without a limit it returns all of them. */
export function feed(filter: FeedFilter = {}, limit?: number, offset = 0) {
  const query = db()
    .select({
      id: transactions.id,
      date: transactions.date,
      type: transactions.type,
      amountCents: transactions.amountCents,
      program: programs.name,
      slug: programs.slug,
    })
    .from(transactions)
    .leftJoin(programs, eq(programs.id, transactions.programId))
    .where(feedWhere(filter))
    .orderBy(desc(transactions.date), asc(transactions.id))
    .$dynamic();
  return limit === undefined ? query : query.limit(limit).offset(offset);
}

export async function feedCount(filter: FeedFilter = {}) {
  const [row] = await db()
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(transactions)
    .leftJoin(programs, eq(programs.id, transactions.programId))
    .where(feedWhere(filter));
  return row!.count;
}

export async function transactionTypes() {
  const rows = await db().selectDistinct({ type: transactions.type }).from(transactions).orderBy(transactions.type);
  return rows.map((row) => row.type);
}

/** Counts for the header, and the date each kind of total runs up to. */
export async function siteCounts() {
  const [[program], [money], [activity]] = await Promise.all([
    db().select({ count: sql<number>`count(*)`.mapWith(Number) }).from(programs),
    db()
      .select({ count: sql<number>`count(*)`.mapWith(Number), asOf: sql<string | null>`max(${transactions.date})::text` })
      .from(transactions),
    db().select({ asOf: sql<string | null>`max(${activityDaily.date})::text` }).from(activityDaily),
  ]);
  return {
    programs: program!.count,
    transactions: money!.count,
    moneyAsOf: money!.asOf,
    activityAsOf: activity!.asOf,
  };
}

/** Every shop item of every program. */
export function allShopItems() {
  return db()
    .select({
      name: shopItems.name,
      price: shopItems.price,
      currency: shopItems.currency,
      program: programs.name,
      slug: programs.slug,
    })
    .from(shopItems)
    .innerJoin(programs, eq(programs.id, shopItems.programId))
    .orderBy(asc(shopItems.name), asc(shopItems.price), asc(programs.name));
}
