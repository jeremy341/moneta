// Queries behind the website. Totals, except the short lists of top shippers.
import { and, asc, desc, eq, gt, gte, isNotNull, like, lt, ne, sql } from "drizzle-orm";
import { briefly } from "./cache.ts";
import { db } from "./client.ts";
import { budgetCents } from "./money.ts";
import {
  countries,
  events,
  fines,
  hcbBalances,
  hcbOrgs,
  meta,
  orgTransfers,
  platformMonths,
  programCountries,
  programFlow,
  programOverlap,
  programs,
  programStats,
  shipCube,
  activityDaily,
  shopItems,
  topShippers,
  transactions,
  type CatalogText,
} from "./schema.ts";

/** A country with fewer ships than this in one program is folded into "Other". */
export const MIN_COUNTRY_SHIPS = 5;

const sum = (column: unknown) => sql<number>`coalesce(sum(${column}), 0)`.mapWith(Number);
const count = sql<number>`count(*)`.mapWith(Number);
const moneyIn = sql<number>`coalesce(sum(${transactions.amountCents}) filter (where ${transactions.amountCents} > 0), 0)`.mapWith(
  Number,
);
const moneyOut = sql<number>`coalesce(-sum(${transactions.amountCents}) filter (where ${transactions.amountCents} < 0), 0)`.mapWith(
  Number,
);
const monthOf = (column: unknown) => sql<string>`date_trunc('month', ${column})::date::text`;

export async function getMeta<T>(key: string): Promise<T | null> {
  const [row] = await db().select({ value: meta.value }).from(meta).where(eq(meta.key, key));
  return (row?.value as T) ?? null;
}

export interface Totals {
  ships: number;
  hours: number;
  shippers: number;
  stars: number;
  programs: number;
  countries: number;
}

export const totals = () => getMeta<Totals>("totals");

export interface Cohort {
  quarter: string;
  /** People active 0, 1, 2 … quarters after their first ship. */
  active: number[];
}

export const cohorts = async () => (await getMeta<Cohort[]>("cohorts")) ?? [];
/** Ships by topic for each month, keyed by the first day of the month. */
export const topicsByMonth = async () => (await getMeta<Record<string, Record<string, number>>>("topicsByMonth")) ?? {};
/** How many ships have an author the lists can name. */
export const shipperCoverage = () => getMeta<{ named: number; ships: number }>("shipperCoverage");
export const programsPerShipper = async () => (await getMeta<number[]>("programsPerShipper")) ?? [];

/** Counts for the header. */
export const siteCounts = briefly(readSiteCounts);

async function readSiteCounts() {
  const [[program], [money], [synced]] = await Promise.all([
    db().select({ count }).from(programs),
    db()
      .select({ count, asOf: sql<string | null>`max(${transactions.date})::text` })
      .from(transactions),
    db().select({ at: meta.updatedAt }).from(meta).where(eq(meta.key, "source:ships")),
  ]);
  const all = await totals();
  return {
    /** Programs with ships, which is what the rankings count. */
    programs: all?.programs ?? program!.count,
    ships: all?.ships ?? 0,
    countries: all?.countries ?? 0,
    transactions: money!.count,
    moneyAsOf: money!.asOf,
    shipsAsOf: synced?.at.toISOString().slice(0, 10) ?? null,
  };
}

export interface ProgramRow {
  id: number;
  slug: string;
  name: string;
  /** From the YSWS Catalog. Null when the catalog does not list the program. */
  status: string | null;
  description: string | null;
  website: string | null;
  slackChannel: string | null;
  slackUrl: string | null;
  opens: string | null;
  deadline: string | null;
  endsAt: string | null;
  shipsId: string | null;
  catalog: CatalogText | null;
  firstApproved: string | null;
  lastApproved: string | null;
  ships: number | null;
  hours: number | null;
  shippers: number | null;
  countries: number | null;
  stars: number | null;
  orgSlug: string | null;
  orgName: string | null;
  balanceCents: number | null;
  raisedCents: number | null;
  spentCents: number | null;
  /** Fines charged minus fines returned. */
  fineCents: number | null;
  budgetCents: number | null;
  costPerHourCents: number | null;
  costPerShipCents: number | null;
}

/** One row of totals per program, joined from every source. A value is null when we do not have it. */
export const programRows = briefly(readProgramRows);

async function readProgramRows(): Promise<ProgramRow[]> {
  const [list, ships, stats, spread, orgs, spend, fined] = await Promise.all([
    db().select().from(programs).orderBy(asc(programs.name)),
    db()
      .select({ id: shipCube.programId, ships: sum(shipCube.ships), hours: sum(shipCube.hours) })
      .from(shipCube)
      .groupBy(shipCube.programId),
    db().select().from(programStats),
    db()
      .select({ id: programCountries.programId, countries: count })
      .from(programCountries)
      .where(sql`${programCountries.country} <> '??'`)
      .groupBy(programCountries.programId),
    db().select().from(hcbOrgs),
    db()
      .select({ id: transactions.programId, out: moneyOut })
      .from(transactions)
      .where(isNotNull(transactions.programId))
      .groupBy(transactions.programId),
    db()
      .select({ id: fines.programId, cents: sum(fines.amountCents) })
      .from(fines)
      .where(isNotNull(fines.programId))
      .groupBy(fines.programId),
  ]);
  const byId = <T extends { id: number | null }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));
  const shipped = byId(ships);
  const spreadBy = byId(spread);
  const spent = byId(spend);
  const finedBy = byId(fined);
  const statsBy = new Map(stats.map((row) => [row.programId, row]));
  const orgBy = new Map(orgs.map((row) => [row.programId, row]));

  return list.map((p) => {
    const a = shipped.get(p.id);
    const s = statsBy.get(p.id);
    const org = orgBy.get(p.id);
    const out = org ? (spent.get(p.id)?.out ?? 0) : null;
    const hours = a?.hours ?? null;
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      status: p.status,
      description: p.description,
      website: p.website,
      slackChannel: p.slackChannel,
      slackUrl: p.slackUrl,
      opens: p.opens,
      deadline: p.deadline,
      endsAt: p.endsAt,
      shipsId: p.shipsId,
      catalog: p.catalog,
      firstApproved: p.firstApproved,
      lastApproved: p.lastApproved,
      ships: a?.ships ?? null,
      hours,
      shippers: s?.shippers ?? null,
      countries: spreadBy.get(p.id)?.countries ?? null,
      stars: s?.stars ?? null,
      orgSlug: org?.slug ?? null,
      orgName: org?.name ?? null,
      balanceCents: org?.balanceCents ?? null,
      raisedCents: org?.raisedCents ?? null,
      spentCents: out,
      fineCents: finedBy.get(p.id)?.cents ?? null,
      budgetCents: hours === null ? null : budgetCents(hours),
      costPerHourCents: out && hours ? Math.round(out / hours) : null,
      costPerShipCents: out && a?.ships ? Math.round(out / a.ships) : null,
    };
  });
}

// Ships over time and by country.

/** Ships and hours per program and month. */
export function monthlyByProgram() {
  return db()
    .select({ programId: shipCube.programId, month: shipCube.month, ships: sum(shipCube.ships), hours: sum(shipCube.hours) })
    .from(shipCube)
    .groupBy(shipCube.programId, shipCube.month)
    .orderBy(shipCube.month);
}

/** Ships and hours per country and month, for one program or for all of them. */
export function countryMonths(programId?: number) {
  return db()
    .select({ month: shipCube.month, country: shipCube.country, ships: sum(shipCube.ships), hours: sum(shipCube.hours) })
    .from(shipCube)
    .where(programId === undefined ? undefined : eq(shipCube.programId, programId))
    .groupBy(shipCube.month, shipCube.country)
    .orderBy(shipCube.month);
}

/** Every month of the whole platform, with the number of programs that had ships. */
export async function platformSeries() {
  const [ships, people, firsts] = await Promise.all([
    db()
      .select({
        month: shipCube.month,
        ships: sum(shipCube.ships),
        hours: sum(shipCube.hours),
        programs: sql<number>`count(distinct ${shipCube.programId})`.mapWith(Number),
      })
      .from(shipCube)
      .groupBy(shipCube.month)
      .orderBy(shipCube.month),
    db().select().from(platformMonths),
    db()
      .select({ month: monthOf(programs.firstApproved), programs: count })
      .from(programs)
      .where(isNotNull(programs.firstApproved))
      .groupBy(monthOf(programs.firstApproved)),
  ]);
  return ships.map((row) => {
    const p = people.find((m) => m.month === row.month);
    return {
      ...row,
      shippers: p?.shippers ?? 0,
      firstTime: p?.firstTime ?? 0,
      newPrograms: firsts.find((m) => m.month === row.month)?.programs ?? 0,
    };
  });
}

/** Approved ships per day, for the calendar. */
export function dailyShips(programId?: number) {
  return db()
    .select({ date: activityDaily.date, ships: sum(activityDaily.ships), hours: sum(activityDaily.hours) })
    .from(activityDaily)
    .where(programId === undefined ? undefined : eq(activityDaily.programId, programId))
    .groupBy(activityDaily.date)
    .orderBy(activityDaily.date);
}

export const countryRows = briefly(async () => db().select().from(countries).orderBy(desc(countries.ships)));

/** A program's countries, biggest first. Small ones are added together under "ZZ". */
export async function programCountryRows(programId: number) {
  const rows = await db()
    .select({
      code: programCountries.country,
      ships: programCountries.ships,
      hours: programCountries.hours,
    })
    .from(programCountries)
    .where(eq(programCountries.programId, programId))
    .orderBy(desc(programCountries.ships));
  const shown = rows.filter((r) => r.ships >= MIN_COUNTRY_SHIPS);
  const rest = rows.filter((r) => r.ships < MIN_COUNTRY_SHIPS);
  if (rest.length) {
    const add = (key: "ships" | "hours") => rest.reduce((n, r) => n + r[key], 0);
    shown.push({ code: "ZZ", ships: add("ships"), hours: add("hours") });
  }
  return shown;
}

/** The programs that take the most ships from one country. */
export function countryPrograms(code: string) {
  return db()
    .select({
      slug: programs.slug,
      name: programs.name,
      ships: programCountries.ships,
      hours: programCountries.hours,
    })
    .from(programCountries)
    .innerJoin(programs, eq(programs.id, programCountries.programId))
    .where(and(eq(programCountries.country, code), sql`${programCountries.ships} >= ${MIN_COUNTRY_SHIPS}`))
    .orderBy(desc(programCountries.ships));
}

/** The biggest countries of every program, for side by side country mixes. */
export function allProgramCountries() {
  return db().select().from(programCountries).orderBy(desc(programCountries.ships));
}

export async function programStatsRow(programId: number) {
  const [row] = await db().select().from(programStats).where(eq(programStats.programId, programId));
  return row ?? null;
}

export function allProgramStats() {
  return db().select().from(programStats);
}

/** Programs that share the most shippers with this one. */
export function programOverlapRows(programId: number, limit = 12) {
  return db()
    .select({ slug: programs.slug, name: programs.name, shared: programOverlap.shared })
    .from(programOverlap)
    .innerJoin(programs, eq(programs.id, programOverlap.otherId))
    .where(eq(programOverlap.programId, programId))
    .orderBy(desc(programOverlap.shared))
    .limit(limit);
}

/** Where this program's shippers came from and where its first-timers went next. */
export async function programFlowRows(programId: number, limit = 8) {
  const [from, to] = await Promise.all([
    db()
      .select({ slug: programs.slug, name: programs.name, shippers: programFlow.shippers })
      .from(programFlow)
      .innerJoin(programs, eq(programs.id, programFlow.programId))
      .where(eq(programFlow.nextId, programId))
      .orderBy(desc(programFlow.shippers))
      .limit(limit),
    db()
      .select({ slug: programs.slug, name: programs.name, shippers: programFlow.shippers })
      .from(programFlow)
      .innerJoin(programs, eq(programs.id, programFlow.nextId))
      .where(eq(programFlow.programId, programId))
      .orderBy(desc(programFlow.shippers))
      .limit(limit),
  ]);
  return { from, to };
}

/** The biggest steps from a first program to a second one, across the whole platform. */
export function topFlows(limit = 20) {
  return db()
    .select({
      from: sql<string>`a.name`,
      to: sql<string>`b.name`,
      shippers: programFlow.shippers,
    })
    .from(programFlow)
    .innerJoin(sql`${programs} as a`, sql`a.id = ${programFlow.programId}`)
    .innerJoin(sql`${programs} as b`, sql`b.id = ${programFlow.nextId}`)
    .orderBy(desc(programFlow.shippers))
    .limit(limit);
}

// Money. Every figure is an HCB ledger line of an organization matched to a program by name.

/** Money in and out of each program's organization, by kind of line. */
export function programTypeTotals() {
  return db()
    .select({ programId: transactions.programId, type: transactions.type, in: moneyIn, out: moneyOut })
    .from(transactions)
    .where(isNotNull(transactions.programId))
    .groupBy(transactions.programId, transactions.type);
}

/** Money each program's organization received from and sent to others, over all time. */
export function programTransferTotals() {
  return db()
    .select({
      programId: orgTransfers.programId,
      direction: orgTransfers.direction,
      other: orgTransfers.other,
      cents: sum(orgTransfers.cents),
    })
    .from(orgTransfers)
    .groupBy(orgTransfers.programId, orgTransfers.direction, orgTransfers.other);
}

/** Money that reached each program's organization before Ships approved its first ship. */
export function receivedBeforeFirstShip() {
  return db()
    .select({ programId: transactions.programId, cents: sum(transactions.amountCents) })
    .from(transactions)
    .innerJoin(programs, eq(programs.id, transactions.programId))
    .where(
      and(
        gt(transactions.amountCents, 0),
        ne(transactions.type, "card_grant_return"),
        lt(transactions.date, programs.firstApproved),
      ),
    )
    .groupBy(transactions.programId);
}

const matched = (programId?: number) =>
  programId === undefined ? isNotNull(transactions.programId) : eq(transactions.programId, programId);

export function monthlyMoney(programId?: number) {
  return db()
    .select({ month: monthOf(transactions.date), in: moneyIn, out: moneyOut })
    .from(transactions)
    .where(matched(programId))
    .groupBy(monthOf(transactions.date))
    .orderBy(monthOf(transactions.date));
}

/** Where matched money came from and what it went to, by HCB transaction kind. */
export function moneyByType(programId?: number) {
  return db()
    .select({ type: transactions.type, in: moneyIn, out: moneyOut, lines: count })
    .from(transactions)
    .where(matched(programId))
    .groupBy(transactions.type)
    .orderBy(transactions.type);
}

export function finesList(programId?: number, limit?: number) {
  const query = db()
    .select({
      id: fines.id,
      date: fines.date,
      amountCents: fines.amountCents,
      program: programs.name,
      slug: programs.slug,
    })
    .from(fines)
    .leftJoin(programs, eq(programs.id, fines.programId))
    .where(programId === undefined ? undefined : eq(fines.programId, programId))
    .orderBy(desc(fines.date), asc(fines.id))
    .$dynamic();
  return limit === undefined ? query : query.limit(limit);
}

export function monthlyFines(programId?: number) {
  return db()
    .select({
      month: monthOf(fines.date),
      charged: sql<number>`coalesce(sum(${fines.amountCents}) filter (where ${fines.amountCents} > 0), 0)`.mapWith(Number),
      returned: sql<number>`coalesce(-sum(${fines.amountCents}) filter (where ${fines.amountCents} < 0), 0)`.mapWith(Number),
    })
    .from(fines)
    .where(programId === undefined ? undefined : eq(fines.programId, programId))
    .groupBy(monthOf(fines.date))
    .orderBy(monthOf(fines.date));
}

export function recentTransactions(programId: number, limit = 50) {
  return db()
    .select({ id: transactions.id, date: transactions.date, type: transactions.type, amountCents: transactions.amountCents })
    .from(transactions)
    .where(eq(transactions.programId, programId))
    .orderBy(desc(transactions.date), asc(transactions.id))
    .limit(limit);
}

export function programEvents(programId?: number) {
  return db()
    .select({
      title: events.title,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      video: events.video,
      program: programs.name,
      slug: programs.slug,
    })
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
    .select({ count })
    .from(transactions)
    .leftJoin(programs, eq(programs.id, transactions.programId))
    .where(feedWhere(filter));
  return row!.count;
}

export async function transactionTypes() {
  const rows = await db().selectDistinct({ type: transactions.type }).from(transactions).orderBy(transactions.type);
  return rows.map((row) => row.type);
}

/** Every shop item of every program. No source is collected for these yet. */
export function allShopItems() {
  return db()
    .select({ name: shopItems.name, price: shopItems.price, currency: shopItems.currency, program: programs.name, slug: programs.slug })
    .from(shopItems)
    .innerJoin(programs, eq(programs.id, shopItems.programId))
    .orderBy(asc(shopItems.name), asc(shopItems.price), asc(programs.name));
}

/** Approved hours per program and day, for one program or all. */
export function dailyHours(programId?: number) {
  return db()
    .select({ programId: activityDaily.programId, date: activityDaily.date, hours: activityDaily.hours })
    .from(activityDaily)
    .where(programId === undefined ? undefined : eq(activityDaily.programId, programId));
}

/** Money that left matched organizations, line by line. */
export function outLines(programId?: number) {
  return db()
    .select({ programId: transactions.programId, date: transactions.date, amountCents: transactions.amountCents })
    .from(transactions)
    .where(and(matched(programId), lt(transactions.amountCents, 0)));
}

/** Money each program's organization received from others, over all time. */
export function transfersIn() {
  return db()
    .select({ other: orgTransfers.other, program: programs.name, cents: sum(orgTransfers.cents) })
    .from(orgTransfers)
    .innerJoin(programs, eq(programs.id, orgTransfers.programId))
    .where(eq(orgTransfers.direction, "in"))
    .groupBy(orgTransfers.other, programs.name);
}

/** Every ledger line of one program, oldest first. */
export function programLedger(programId: number) {
  return db()
    .select({
      id: transactions.id,
      date: transactions.date,
      type: transactions.type,
      amountCents: transactions.amountCents,
      receipts: transactions.receipts,
      receiptMissing: transactions.receiptMissing,
    })
    .from(transactions)
    .where(eq(transactions.programId, programId))
    .orderBy(asc(transactions.date), asc(transactions.id));
}

/** Money moved between one program's organization and others, per month. */
export function programTransfers(programId: number) {
  return db()
    .select({
      month: orgTransfers.month,
      direction: orgTransfers.direction,
      other: orgTransfers.other,
      otherSlug: programs.slug,
      cents: orgTransfers.cents,
      lines: orgTransfers.lines,
    })
    .from(orgTransfers)
    .leftJoin(programs, eq(programs.id, orgTransfers.otherProgramId))
    .where(eq(orgTransfers.programId, programId))
    .orderBy(asc(orgTransfers.month));
}

/** The balance of a program's organization on each day it was read, oldest first. */
export function programBalances(programId: number) {
  return db()
    .select({ date: hcbBalances.date, balanceCents: hcbBalances.balanceCents })
    .from(hcbBalances)
    .innerJoin(hcbOrgs, eq(hcbOrgs.id, hcbBalances.orgId))
    .where(eq(hcbOrgs.programId, programId))
    .orderBy(asc(hcbBalances.date));
}

export async function programOrg(programId: number) {
  const [row] = await db().select().from(hcbOrgs).where(eq(hcbOrgs.programId, programId));
  return row ?? null;
}

/** When each source was last read, and how many rows came out of it. */
export async function sourceStatus() {
  const rows = await db().select().from(meta).where(like(meta.key, "source:%")).orderBy(meta.key);
  return rows.map((row) => ({
    source: row.key.slice("source:".length),
    at: row.updatedAt,
    ...(row.value as { url: string; rows: number }),
  }));
}

/** The last day any program had an approval. */
export async function latestShipDate() {
  const [row] = await db().select({ at: sql<string | null>`max(${activityDaily.date})::text` }).from(activityDaily);
  return row?.at ?? null;
}

/** Approved ships per program and day, from a date on. */
export function dailyByProgram(since: string) {
  return db()
    .select({ programId: activityDaily.programId, date: activityDaily.date, ships: activityDaily.ships, hours: activityDaily.hours })
    .from(activityDaily)
    .where(gte(activityDaily.date, since));
}

/** Matched money per program and day, from a date on. */
export function moneyByDay(since: string) {
  return db()
    .select({ programId: transactions.programId, date: transactions.date, in: moneyIn, out: moneyOut })
    .from(transactions)
    .where(and(isNotNull(transactions.programId), gte(transactions.date, since)))
    .groupBy(transactions.programId, transactions.date);
}

/** The shippers with the most approved hours: everywhere, in one program or from one country. */
export function shipperList(scope: "all" | "program" | "country", key = "") {
  return db()
    .select({
      rank: topShippers.rank,
      slug: topShippers.slug,
      handle: topShippers.handle,
      ships: topShippers.ships,
      hours: topShippers.hours,
      programs: topShippers.programs,
    })
    .from(topShippers)
    .where(and(eq(topShippers.scope, scope), eq(topShippers.key, key)))
    .orderBy(asc(topShippers.rank));
}
