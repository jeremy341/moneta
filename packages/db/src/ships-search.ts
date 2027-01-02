// The ship search: every ship, narrowed by words and filters. Only what Ships publishes.
import { and, asc, desc, eq, gte, ilike, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "./client.ts";
import { countries, people, programs, ships } from "./schema.ts";

export const SHIPS_PAGE = 50;
export const SHIPS_CSV_MAX = 5000;

export const SHIP_SORTS = [
  ["newest", "Newest"],
  ["hours", "Most hours"],
  ["stars", "Most stars"],
] as const;
export type ShipSort = (typeof SHIP_SORTS)[number][0];

export interface ShipQuery {
  q: string;
  /** Program slug, or empty for every program. */
  program: string;
  /** Two letter country code, or empty for every country. */
  country: string;
  year: number | null;
  /** Minimum approved hours. */
  min: number | null;
  sort: ShipSort;
}

/** Reads a search from an address. Anything that makes no sense is ignored. */
export function readShipQuery(params: URLSearchParams): ShipQuery {
  // Postgres refuses the null character in text.
  const text = (key: string, max: number) => (params.get(key) ?? "").replaceAll("\0", "").trim().slice(0, max);
  const country = text("country", 2).toUpperCase();
  const year = Number(text("year", 4));
  const min = Number(text("min", 12));
  const sort = text("sort", 10);
  return {
    q: text("q", 200),
    program: text("program", 100),
    country: /^[A-Z]{2}$/.test(country) ? country : "",
    year: Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : null,
    min: Number.isFinite(min) && min > 0 ? Math.min(min, 1_000_000) : null,
    sort: SHIP_SORTS.find(([id]) => id === sort)?.[0] ?? "newest",
  };
}

/** The search as a query string, without anything left at its default. */
export function shipParams(query: ShipQuery, page = 1) {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.program) params.set("program", query.program);
  if (query.country) params.set("country", query.country);
  if (query.year !== null) params.set("year", String(query.year));
  if (query.min !== null) params.set("min", String(query.min));
  if (query.sort !== "newest") params.set("sort", query.sort);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Matches the project name or either link. Wildcards the user types are taken literally. */
function matching(term: string) {
  if (!term) return undefined;
  // A pasted address should match however it was written: with or without https, www, a last slash.
  const bare = term.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, "") || term;
  const pattern = `%${bare.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return or(ilike(ships.name, pattern), ilike(ships.codeUrl, pattern), ilike(ships.demoUrl, pattern));
}

function filtered({ q, program, country, year, min }: ShipQuery) {
  return and(
    matching(q),
    program ? eq(ships.programId, db().select({ id: programs.id }).from(programs).where(eq(programs.slug, program))) : undefined,
    country ? eq(ships.country, country) : undefined,
    year === null ? undefined : and(gte(ships.approvedAt, `${year}-01-01`), lt(ships.approvedAt, `${year + 1}-01-01`)),
    min === null ? undefined : gte(ships.hours, min),
  );
}

// The ship id comes last so that pages never repeat or skip a ship.
const order: Record<ShipSort, SQL[]> = {
  newest: [sql`${ships.approvedAt} desc nulls last`, asc(ships.name), asc(ships.shipId)],
  hours: [desc(ships.hours), sql`${ships.approvedAt} desc nulls last`, asc(ships.shipId)],
  stars: [desc(ships.stars), desc(ships.hours), asc(ships.shipId)],
};

function rowsFor(query: ShipQuery, limit: number, offset: number) {
  return db()
    .select({
      name: ships.name,
      demoUrl: ships.demoUrl,
      codeUrl: ships.codeUrl,
      hours: ships.hours,
      approvedAt: ships.approvedAt,
      stars: ships.stars,
      country: ships.country,
      programSlug: programs.slug,
      programName: programs.name,
      personSlug: ships.personSlug,
      personHandle: people.handle,
      personName: people.displayName,
    })
    .from(ships)
    .innerJoin(programs, eq(programs.id, ships.programId))
    .leftJoin(people, eq(people.slug, ships.personSlug))
    .where(filtered(query))
    .orderBy(...order[query.sort])
    .limit(limit)
    .offset(offset);
}

/** One page of matches, with how many there are and their hours. A page past the end gives the last. */
export async function searchShips(query: ShipQuery, asked = 1) {
  const [totals] = await db()
    .select({
      total: sql<number>`count(*)`.mapWith(Number),
      hours: sql<number>`coalesce(sum(${ships.hours}), 0)`.mapWith(Number),
    })
    .from(ships)
    .where(filtered(query));
  const { total, hours } = totals!;
  const pages = Math.max(1, Math.ceil(total / SHIPS_PAGE));
  const page = Number.isInteger(asked) && asked > 0 ? Math.min(asked, pages) : 1;
  const rows = total ? await rowsFor(query, SHIPS_PAGE, (page - 1) * SHIPS_PAGE) : [];
  return { rows, total, hours, page, pages };
}

/** The first matches in the chosen order, for the CSV file. */
export function shipExport(query: ShipQuery) {
  return rowsFor(query, SHIPS_CSV_MAX, 0);
}

/** What the filters can be set to: only programs, countries and years that have ships. */
export async function shipChoices() {
  const [programList, countryList, [span]] = await Promise.all([
    db()
      .select({ slug: programs.slug, name: programs.name })
      .from(programs)
      .where(sql`exists (select 1 from ${ships} where ${ships.programId} = ${programs.id})`)
      .orderBy(sql`lower(${programs.name})`),
    db().select({ code: countries.code }).from(countries).where(ne(countries.code, "??")),
    db()
      .select({
        first: sql<number | null>`extract(year from min(${ships.approvedAt}))::int`,
        last: sql<number | null>`extract(year from max(${ships.approvedAt}))::int`,
      })
      .from(ships),
  ]);
  const { first, last } = span!;
  const years = first === null || last === null ? [] : Array.from({ length: last - first + 1 }, (_, i) => last - i);
  return { programs: programList, countries: countryList.map((c) => c.code), years };
}
