// The people pages: a searchable ranking and one page per person. Only what Ships publishes.
import { and, asc, desc, eq, gt, ilike, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { db } from "./client.ts";
import { projectKeys, repoKey } from "./repo.ts";
import { people, programs, ships, topShippers, loggedProjects } from "./schema.ts";

export const PEOPLE_PAGE = 100;
/** A list of people needs at least this many people, so no one is singled out from a few. */
export const MIN_GROUP = 5;

/** What the board can be sorted by, with its name on the page. */
export const BOARD_SORTS = [
  ["hours", "Hours"],
  ["ships", "Ships"],
  ["programs", "Programs"],
  ["stars", "Stars"],
] as const;
export type BoardSort = (typeof BOARD_SORTS)[number][0];

const count = sql<number>`count(*)`.mapWith(Number);
const sum = (column: unknown) => sql<number>`coalesce(sum(${column}), 0)`.mapWith(Number);

/** The pattern for a search. Wildcards the user types are taken literally. */
const contains = (term: string) => `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Matches a name, a GitHub name, or any other GitHub name the person was recorded under. */
function matching(term: string) {
  // Postgres refuses a zero byte in text.
  const text = term.replaceAll("\0", "").trim();
  if (!text) return undefined;
  const pattern = contains(text);
  return or(
    ilike(people.handle, pattern),
    ilike(people.displayName, pattern),
    sql`${people.otherHandles}::text ilike ${pattern}`,
  );
}

/** Each person's totals, over everything or only one program and/or country. */
function standings(programId?: number, country?: string) {
  if (programId === undefined && !country) {
    return db()
      .select({
        slug: sql<string>`${people.slug}`.as("s_slug"),
        ships: sql<number>`${people.ships}`.mapWith(Number).as("s_ships"),
        hours: sql<number>`${people.hours}`.mapWith(Number).as("s_hours"),
        programs: sql<number>`${people.programs}`.mapWith(Number).as("s_programs"),
        stars: sql<number>`${people.stars}`.mapWith(Number).as("s_stars"),
      })
      .from(people)
      .where(gt(people.hours, 0))
      .as("standings");
  }
  return db()
    .select({
      slug: sql<string>`${ships.personSlug}`.as("s_slug"),
      ships: count.as("s_ships"),
      hours: sum(ships.hours).as("s_hours"),
      programs: sql<number>`count(distinct ${ships.programId})`.mapWith(Number).as("s_programs"),
      stars: sum(ships.stars).as("s_stars"),
    })
    .from(ships)
    .where(
      and(
        isNotNull(ships.personSlug),
        programId === undefined ? undefined : eq(ships.programId, programId),
        country ? eq(ships.country, country) : undefined,
      ),
    )
    .groupBy(ships.personSlug)
    .having(sql`sum(${ships.hours}) > 0`)
    .as("standings");
}

export interface BoardQuery {
  q?: string;
  programId?: number;
  country?: string;
  sort?: BoardSort;
  page?: number;
  size?: number;
}

/**
 * People with approved hours, ranked by the chosen figure within the chosen program and country.
 * A search narrows the rows; ranks stay the same. Equal figures share a rank. A group of fewer
 * than MIN_GROUP people gives no rows.
 */
export async function peopleBoard({ q = "", programId, country, sort = "hours", page = 1, size = PEOPLE_PAGE }: BoardQuery = {}) {
  const base = standings(programId, country);
  const ranked = db()
    .select({
      slug: base.slug,
      ships: base.ships,
      hours: base.hours,
      programs: base.programs,
      stars: base.stars,
      rank: sql<number>`rank() over (order by ${base[sort]} desc)`.mapWith(Number).as("s_rank"),
    })
    .from(base)
    .as("ranked");

  const where = matching(q);
  const [[everyone], [found]] = await Promise.all([
    db().select({ n: count }).from(ranked),
    db().select({ n: count }).from(ranked).innerJoin(people, eq(people.slug, ranked.slug)).where(where),
  ]);
  const group = everyone!.n;
  const total = group < MIN_GROUP ? 0 : found!.n;
  const pages = Math.max(1, Math.ceil(total / size));
  const shown = Math.min(Math.max(1, Math.floor(page) || 1), pages);

  const rows =
    total === 0
      ? []
      : await db()
          .select({
            rank: ranked.rank,
            slug: people.slug,
            handle: people.handle,
            displayName: people.displayName,
            ships: ranked.ships,
            hours: ranked.hours,
            programs: ranked.programs,
            stars: ranked.stars,
            country: people.country,
            lastApproved: people.lastApproved,
          })
          .from(ranked)
          .innerJoin(people, eq(people.slug, ranked.slug))
          .where(where)
          .orderBy(desc(ranked[sort]), desc(ranked.hours), desc(ranked.ships), asc(people.slug))
          .limit(size)
          .offset((shown - 1) * size);

  return { rows, group, total, pages, page: shown };
}

/** The share of the ships in a program and/or country that belong to someone on its list. Null with no ships. */
export async function listCoverage(programId?: number, country?: string) {
  const [row] = await db()
    .select({ owned: sql<number>`count(${ships.personSlug})`.mapWith(Number), all: count })
    .from(ships)
    .where(and(programId === undefined ? undefined : eq(ships.programId, programId), country ? eq(ships.country, country) : undefined));
  return row && row.all > 0 ? row.owned / row.all : null;
}

/** The programs and countries that have enough people for a list of their own. */
export async function boardOptions() {
  const named = sql<number>`count(distinct ${ships.personSlug})`.mapWith(Number);
  const counted = and(isNotNull(ships.personSlug), gt(ships.hours, 0));
  const [byProgram, byCountry] = await Promise.all([
    db()
      .select({ id: programs.id, slug: programs.slug, shipsId: programs.shipsId, name: programs.name, people: named })
      .from(ships)
      .innerJoin(programs, eq(programs.id, ships.programId))
      .where(counted)
      .groupBy(programs.id, programs.slug, programs.shipsId, programs.name)
      .having(sql`count(distinct ${ships.personSlug}) >= ${MIN_GROUP}`)
      .orderBy(sql`lower(${programs.name})`),
    db()
      .select({ code: ships.country, people: named })
      .from(ships)
      .where(and(counted, ne(ships.country, "??")))
      .groupBy(ships.country)
      .having(sql`count(distinct ${ships.personSlug}) >= ${MIN_GROUP}`),
  ]);
  return { programs: byProgram, countries: byCountry };
}

/** A program by its page address or its Ships id, for a list limited to it. */
export async function boardProgram(by: { slug: string } | { shipsId: string }) {
  const [program] = await db()
    .select({ id: programs.id, slug: programs.slug, shipsId: programs.shipsId, name: programs.name })
    .from(programs)
    .where("slug" in by ? eq(programs.slug, by.slug.replaceAll("\0", "")) : eq(programs.shipsId, by.shipsId))
    .limit(1);
  return program ?? null;
}

/** The person with the most approved hours in each program or each country, most hours first. */
export function listLeaders(scope: "program" | "country") {
  return db()
    .select({
      key: topShippers.key,
      slug: topShippers.slug,
      handle: topShippers.handle,
      displayName: people.displayName,
      hours: topShippers.hours,
      programSlug: programs.slug,
      programName: programs.name,
    })
    .from(topShippers)
    .innerJoin(people, eq(people.slug, topShippers.slug))
    .leftJoin(programs, and(eq(topShippers.scope, "program"), eq(programs.shipsId, topShippers.key)))
    .where(and(eq(topShippers.scope, scope), eq(topShippers.rank, 1)))
    .orderBy(desc(topShippers.hours), asc(topShippers.key));
}

/** For the search box: the best matches, as names and addresses only. */
export function searchPeople(term: string, limit = 12) {
  return db()
    .select({ slug: people.slug, handle: people.handle, displayName: people.displayName, hours: people.hours, ships: people.ships })
    .from(people)
    .where(and(gt(people.hours, 0), matching(term)))
    .orderBy(desc(people.hours), asc(people.slug))
    .limit(limit);
}

/** A person's place by approved hours in each program they shipped to. Only lists of MIN_GROUP or more. */
function programPlaces(slug: string) {
  const theirs = db().select({ id: ships.programId }).from(ships).where(eq(ships.personSlug, slug));
  const all = db()
    .select({ programId: ships.programId, hours: sum(ships.hours).as("all_hours") })
    .from(ships)
    .where(and(isNotNull(ships.personSlug), inArray(ships.programId, theirs)))
    .groupBy(ships.programId, ships.personSlug)
    .having(sql`sum(${ships.hours}) > 0`)
    .as("everyone");
  const mine = db()
    .select({ programId: ships.programId, hours: sum(ships.hours).as("my_hours") })
    .from(ships)
    .where(eq(ships.personSlug, slug))
    .groupBy(ships.programId)
    .having(sql`sum(${ships.hours}) > 0`)
    .as("mine");
  return db()
    .select({
      programId: all.programId,
      rank: sql<number>`count(*) filter (where ${all.hours} > ${mine.hours}) + 1`.mapWith(Number),
      of: count,
    })
    .from(all)
    .innerJoin(mine, eq(mine.programId, all.programId))
    .groupBy(all.programId, mine.hours)
    .having(sql`count(*) >= ${MIN_GROUP}`);
}

/** A person's place by the approved hours they shipped from one country. */
async function countryPlace(slug: string, country: string) {
  const base = standings(undefined, country);
  const mine = sql`(select sum(${ships.hours}) from ${ships} where ${ships.personSlug} = ${slug} and ${ships.country} = ${country})`;
  const [row] = await db()
    .select({
      rank: sql<number>`count(*) filter (where ${base.hours} > ${mine}) + 1`.mapWith(Number),
      of: count,
      listed: sql<boolean>`coalesce(bool_or(${base.slug} = ${slug}), false)`,
    })
    .from(base);
  return row && row.listed && row.of >= MIN_GROUP ? { code: country, rank: row.rank, of: row.of } : null;
}

export async function personBySlug(slug: string) {
  const [person] = await db().select().from(people).where(eq(people.slug, slug.replaceAll("\0", "").toLowerCase()));
  if (!person) return null;
  const key = person.slug;

  const [[overall], [typical], places, fromCountry, byProgram, shipRows, byMonth] = await Promise.all([
    db()
      .select({
        above: sql<number>`count(*) filter (where ${people.hours} > ${person.hours})`.mapWith(Number),
        aboveShips: sql<number>`count(*) filter (where ${people.ships} > ${person.ships})`.mapWith(Number),
        aboveStars: sql<number>`count(*) filter (where ${people.stars} > ${person.stars})`.mapWith(Number),
        of: count,
      })
      .from(people)
      .where(gt(people.hours, 0)),
    db()
      .select({ hours: sql<number>`coalesce(percentile_cont(0.5) within group (order by ${ships.hours}), 0)`.mapWith(Number) })
      .from(ships),
    programPlaces(key),
    person.country ? countryPlace(key, person.country) : null,
    db()
      .select({
        id: programs.id,
        slug: programs.slug,
        name: programs.name,
        ships: count,
        hours: sum(ships.hours),
        first: sql<string | null>`min(${ships.approvedAt})::text`,
        last: sql<string | null>`max(${ships.approvedAt})::text`,
      })
      .from(ships)
      .innerJoin(programs, eq(programs.id, ships.programId))
      .where(eq(ships.personSlug, key))
      .groupBy(programs.id, programs.slug, programs.name)
      .orderBy(desc(sum(ships.hours)), asc(programs.name)),
    db()
      .select({
        shipId: ships.shipId,
        name: ships.name,
        demoUrl: ships.demoUrl,
        codeUrl: ships.codeUrl,
        hours: ships.hours,
        shipsHours: ships.shipsHours,
        approvedAt: ships.approvedAt,
        stars: ships.stars,
        country: ships.country,
        handleRecorded: ships.handleRecorded,
        topics: ships.topics,
        programSlug: programs.slug,
        programName: programs.name,
        programShipsId: sql<string>`coalesce(${programs.shipsId}, '')`,
      })
      .from(ships)
      .innerJoin(programs, eq(programs.id, ships.programId))
      .where(eq(ships.personSlug, key))
      .orderBy(sql`${ships.approvedAt} desc nulls last`, asc(ships.name)),
    db()
      .select({
        month: sql<string>`date_trunc('month', ${ships.approvedAt})::date::text`,
        ships: count,
        hours: sum(ships.hours),
      })
      .from(ships)
      .where(and(eq(ships.personSlug, key), isNotNull(ships.approvedAt)))
      .groupBy(sql`1`)
      .orderBy(sql`1`),
  ]);

  const placeIn = new Map(places.map((p) => [p.programId, { rank: p.rank, of: p.of }]));
  return {
    person,
    /** Null for someone with no approved hours, who is on no list. */
    place: person.hours > 0 ? { rank: overall!.above + 1, of: overall!.of, byShips: overall!.aboveShips + 1, byStars: overall!.aboveStars + 1 } : null,
    /** The middle approved hours of all ships, to compare against. */
    typicalHours: typical!.hours,
    countryPlace: fromCountry,
    byProgram: byProgram.map(({ id, ...row }) => ({ ...row, place: placeIn.get(id) ?? null })),
    ...(await withProjects(shipRows, [person.handle, ...person.otherHandles])),
    byMonth,
  };
}

/** The programs whose own sites log time on a project. See the `logged` collector. */
const LOGGED_SITES: Record<string, string> = { fallout: "Fallout", macondo: "Macondo", stardance: "Stardance" };

interface LoggedRow {
  programShipsId: string;
  codeUrl: string | null;
  hours: number;
  shipsHours: number | null;
}

/**
 * Adds the time a program's own site logs on a ship's repository, when it is more than the approved
 * hours this person has on that repository. It goes on their newest ship there only. A repository
 * that more than one project on the site points at is left out, because the time could be anyone's.
 * A ship whose hours were raised from Stardance also gets what Ships holds for it.
 */
async function withLogged<T extends LoggedRow>(rows: T[]) {
  const keyOf = (row: T) => {
    const repo = LOGGED_SITES[row.programShipsId] ? repoKey(row.codeUrl) : null;
    return repo ? `${row.programShipsId}|${repo}` : null;
  };
  const approved = new Map<string, number>();
  for (const row of rows) {
    const key = keyOf(row);
    if (key) approved.set(key, (approved.get(key) ?? 0) + row.hours);
  }
  const found = approved.size
    ? await db()
        .select({
          program: loggedProjects.program,
          repo: loggedProjects.repo,
          id: sql<number>`min(${loggedProjects.projectId})`.mapWith(Number),
          seconds: sql<number>`coalesce(max(${loggedProjects.seconds}), 0)`.mapWith(Number),
        })
        .from(loggedProjects)
        .where(inArray(loggedProjects.repo, [...new Set([...approved.keys()].map((k) => k.slice(k.indexOf("|") + 1)))]))
        .groupBy(loggedProjects.program, loggedProjects.repo)
        .having(sql`count(*) = 1`)
    : [];
  const byKey = new Map(found.map((p) => [`${p.program}|${p.repo}`, p]));
  const shown = new Set<string>();
  return rows.map((row) => {
    const key = keyOf(row) ?? "";
    const project = byKey.get(key);
    const hours = (project?.seconds ?? 0) / 3600;
    const more = !!project && !shown.has(key) && hours > approved.get(key)! + 0.5;
    if (more) shown.add(key);
    // Only Stardance's project pages are known to open without signing in.
    const url = project && row.programShipsId === "stardance" ? `https://stardance.hackclub.com/projects/${project.id}` : null;
    return {
      ...row,
      counted: row.shipsHours === null ? null : { shipsHours: row.shipsHours, url },
      logged: more
        ? {
            hours,
            site: LOGGED_SITES[row.programShipsId]!,
            url,
          }
        : null,
    };
  });
}

/**
 * A person's ships, and the same ships gathered into projects. Ships keeps one record for each
 * approval, so a project's hours are the sum of its records. See `projectKeys` for what is one project.
 */
async function withProjects<T extends LoggedRow & { shipId: string; programSlug: string; approvedAt: string | null; stars: number }>(
  rows: T[],
  handles: string[],
) {
  const ships = await withLogged(rows);
  const keys = projectKeys(ships, handles);
  const groups = new Map<string, { part: string; records: typeof ships }>();
  ships.forEach((ship, i) => {
    const { key, part } = keys[i]!;
    const group = groups.get(key);
    if (group) group.records.push(ship);
    else groups.set(key, { part, records: [ship] });
  });
  const round = (hours: number) => Math.round(hours * 100) / 100;
  // Rows come newest first, so the first of each group names the project.
  const projects = [...groups.values()].map(({ part, records }) => {
    let total = 0;
    /** Each approval, oldest first, with the hours the project had after it. */
    const history = [...records].reverse().map((r) => {
      total = round(total + r.hours);
      return { shipId: r.shipId, approvedAt: r.approvedAt, hours: r.hours, total };
    });
    return {
      ...records[0]!,
      /** The pull request, folder or file, where the repository holds several projects. */
      part,
      hours: total,
      stars: Math.max(...records.map((r) => r.stars)),
      logged: records.find((r) => r.logged)?.logged ?? null,
      /** Set where the hours count more than Ships holds: what Ships has for the whole project. */
      counted: records.some((r) => r.counted)
        ? {
            shipsHours: round(records.reduce((sum, r) => sum + (r.shipsHours ?? r.hours), 0)),
            url: records.find((r) => r.counted)!.counted!.url,
          }
        : null,
      history,
    };
  });
  return { ships, projects };
}

export type PersonPage = NonNullable<Awaited<ReturnType<typeof personBySlug>>>;
