// Queries the public API needs that no page does. Same rules as the pages: only what Ships publishes
// about a person, no money next to a name, no Slack ids, emails or transaction text.
import { and, asc, desc, eq, gte, ilike, inArray, isNotNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "./client.ts";
import { projectKeys, repoKey } from "./repo.ts";
import { activityDaily, people, programs, ships, transactions } from "./schema.ts";

export interface ShipFilter {
  q?: string;
  programId?: number;
  country?: string;
  /** A person's page address. */
  person?: string;
  /** Approval dates, both inclusive, as YYYY-MM-DD. */
  from?: string;
  to?: string;
  minHours?: number;
  maxHours?: number;
}

export const API_SHIP_SORTS = ["newest", "oldest", "hours", "stars"] as const;
export type ApiShipSort = (typeof API_SHIP_SORTS)[number];

const literal = (term: string) => `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function where({ q, programId, country, person, from, to, minHours, maxHours }: ShipFilter) {
  return and(
    q ? or(ilike(ships.name, literal(q)), ilike(ships.codeUrl, literal(q)), ilike(ships.demoUrl, literal(q))) : undefined,
    programId === undefined ? undefined : eq(ships.programId, programId),
    country ? eq(ships.country, country) : undefined,
    person ? eq(ships.personSlug, person) : undefined,
    from ? gte(ships.approvedAt, from) : undefined,
    to ? lte(ships.approvedAt, to) : undefined,
    minHours === undefined ? undefined : gte(ships.hours, minHours),
    maxHours === undefined ? undefined : lte(ships.hours, maxHours),
  );
}

// The ship id comes last so that pages never repeat or skip a ship.
const order: Record<ApiShipSort, SQL[]> = {
  newest: [sql`${ships.approvedAt} desc nulls last`, asc(ships.shipId)],
  oldest: [sql`${ships.approvedAt} asc nulls last`, asc(ships.shipId)],
  hours: [desc(ships.hours), asc(ships.shipId)],
  stars: [desc(ships.stars), asc(ships.shipId)],
};

const columns = {
  id: ships.shipId,
  name: ships.name,
  hours: ships.hours,
  shipsHours: ships.shipsHours,
  approvedAt: ships.approvedAt,
  stars: ships.stars,
  country: ships.country,
  codeUrl: ships.codeUrl,
  demoUrl: ships.demoUrl,
  programSlug: programs.slug,
  programName: programs.name,
  shipsProgramId: programs.shipsId,
  personSlug: ships.personSlug,
  personHandle: people.handle,
  personName: people.displayName,
  otherHandles: people.otherHandles,
};

const rows = () =>
  db()
    .select(columns)
    .from(ships)
    .innerJoin(programs, eq(programs.id, ships.programId))
    .leftJoin(people, eq(people.slug, ships.personSlug));

export type ApiShip = Awaited<ReturnType<typeof rows>>[number];

/** Matching ships in the chosen order. Without a limit it returns all of them. */
export function apiShips(filter: ShipFilter, sort: ApiShipSort = "newest", limit?: number, offset = 0) {
  const query = rows()
    .where(where(filter))
    .orderBy(...order[sort])
    .$dynamic();
  return limit === undefined ? query : query.limit(limit).offset(offset);
}

export async function apiShipTotals(filter: ShipFilter) {
  const [row] = await db()
    .select({
      ships: sql<number>`count(*)`.mapWith(Number),
      hours: sql<number>`coalesce(round(sum(${ships.hours}), 2), 0)`.mapWith(Number),
    })
    .from(ships)
    .where(where(filter));
  return row!;
}

export async function apiShip(id: string) {
  const [row] = await rows().where(eq(ships.shipId, id.replaceAll("\0", ""))).limit(1);
  return row ?? null;
}

/** Ships whose code link is in one of these repositories (see `repoKey`), oldest first. */
export async function shipsInRepos(repos: string[]) {
  if (!repos.length) return [];
  const wanted = new Set(repos);
  const inWanted = (url: string | null) => wanted.has(repoKey(url) ?? "");
  if (repos.length <= 20) {
    // The pattern also catches longer names such as owner/repo-two, so each link is checked again.
    const found = await rows()
      .where(or(...repos.map((repo) => ilike(ships.codeUrl, literal(repo)))))
      .orderBy(...order.oldest);
    return found.filter((s) => inWanted(s.codeUrl));
  }
  // A long list is quicker to check here than as that many patterns in the database.
  const links = await db().select({ id: ships.shipId, codeUrl: ships.codeUrl }).from(ships).where(isNotNull(ships.codeUrl));
  const ids = links.filter((s) => inWanted(s.codeUrl)).map((s) => s.id);
  return ids.length ? rows().where(inArray(ships.shipId, ids)).orderBy(...order.oldest) : [];
}

/**
 * Ships gathered into projects, the way the person pages do it. Ships keeps one record for each
 * approval, so a project's hours are the sum of its records. Pass the ships oldest first.
 */
export function groupProjects(found: ApiShip[]) {
  const byPerson = new Map<string, ApiShip[]>();
  for (const ship of found) {
    const theirs = byPerson.get(ship.personSlug ?? "");
    if (theirs) theirs.push(ship);
    else byPerson.set(ship.personSlug ?? "", [ship]);
  }
  const round = (hours: number) => Math.round(hours * 100) / 100;
  return [...byPerson.values()].flatMap((theirs) => {
    const { personHandle, otherHandles } = theirs[0]!;
    const keys = projectKeys(
      theirs.map((s) => ({ shipId: s.id, programSlug: s.programSlug, codeUrl: s.codeUrl })),
      personHandle ? [personHandle, ...(otherHandles ?? [])] : [],
    );
    const groups = new Map<string, { part: string; records: ApiShip[] }>();
    theirs.forEach((ship, i) => {
      const { key, part } = keys[i]!;
      const group = groups.get(key);
      if (group) group.records.push(ship);
      else groups.set(key, { part, records: [ship] });
    });
    return [...groups.values()].map(({ part, records }) => {
      let total = 0;
      const history = records.map((r) => {
        total = round(total + r.hours);
        return { shipId: r.id, approvedAt: r.approvedAt, hours: r.hours, total };
      });
      return {
        /** The newest record, which names the project. */
        latest: records.at(-1)!,
        part,
        hours: total,
        stars: Math.max(...records.map((r) => r.stars)),
        firstApproved: records[0]!.approvedAt,
        lastApproved: records.at(-1)!.approvedAt,
        history,
      };
    });
  });
}

export type ApiProject = ReturnType<typeof groupProjects>[number];

export { HOUR_BUCKETS } from "./schema.ts";
export const INTERVALS = ["day", "week", "month", "quarter", "year"] as const;
export type Interval = (typeof INTERVALS)[number];

/** Approved ships and hours per period, by approval date. Periods with none are left out. */
export function shipSeries(interval: Interval, { programId, from, to }: Pick<ShipFilter, "programId" | "from" | "to">) {
  // `interval` is one of the fixed words above, so it is safe to write into the query.
  const period = sql<string>`date_trunc(${sql.raw(`'${interval}'`)}, ${activityDaily.date})::date::text`;
  return db()
    .select({
      period,
      ships: sql<number>`sum(${activityDaily.ships})`.mapWith(Number),
      hours: sql<number>`round(sum(${activityDaily.hours}), 2)`.mapWith(Number),
    })
    .from(activityDaily)
    .where(
      and(
        programId === undefined ? undefined : eq(activityDaily.programId, programId),
        from ? gte(activityDaily.date, from) : undefined,
        to ? lte(activityDaily.date, to) : undefined,
      ),
    )
    .groupBy(sql`1`)
    .orderBy(sql`1`);
}

export interface TransactionFilter {
  programId?: number;
  direction?: "in" | "out";
  type?: string;
  from?: string;
  to?: string;
}

/** Ledger lines of organizations matched to a program, without their text. */
export async function apiTransactions({ programId, direction, type, from, to }: TransactionFilter, limit: number, offset: number) {
  const matching = and(
    programId === undefined ? sql`${transactions.programId} is not null` : eq(transactions.programId, programId),
    direction === "in" ? sql`${transactions.amountCents} > 0` : undefined,
    direction === "out" ? sql`${transactions.amountCents} < 0` : undefined,
    type ? eq(transactions.type, type) : undefined,
    from ? gte(transactions.date, from) : undefined,
    to ? lte(transactions.date, to) : undefined,
  );
  const [[total], list] = await Promise.all([
    db().select({ n: sql<number>`count(*)`.mapWith(Number) }).from(transactions).where(matching),
    db()
      .select({
        id: transactions.id,
        date: transactions.date,
        type: transactions.type,
        amountCents: transactions.amountCents,
        program: programs.slug,
      })
      .from(transactions)
      .innerJoin(programs, eq(programs.id, transactions.programId))
      .where(matching)
      .orderBy(desc(transactions.date), asc(transactions.id))
      .limit(limit)
      .offset(offset),
  ]);
  return { total: total!.n, rows: list };
}
