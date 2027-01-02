// Builds the ship records and works out who each belongs to, for the ship search, the people pages
// and the short lists of top shippers.
//
// A person is their Slack account when Ships has one, the same key its own /users pages use. Ships
// without a Slack account belong to the GitHub name the program recorded. Only a name the program
// recorded is used: a name guessed from a repository's owner can belong to someone else, so it is
// shown on a ship but never makes a person. Only people with a recorded name get a page.
import type { schema } from "@moneta/db";

/** The parts of one Ships record this needs. */
export interface Slim {
  id: string;
  program: string;
  name: string;
  demo: string | null;
  code: string | null;
  hours: number;
  /** What Ships holds, where `hours` counts more. */
  shipsHours: number | null;
  at: string | null;
  stars: number;
  /** Country code, or "??" when Ships does not know it. */
  country: string;
  slack: string | null;
  /** The GitHub name the program recorded, or null. */
  recorded: string | null;
  display: string | null;
  topics: string[];
}

type PersonRow = typeof schema.people.$inferInsert;
type ShipRow = Omit<typeof schema.ships.$inferInsert, "programId"> & { program: string };

/** A list of people needs at least this many people, so no one is singled out from a few. */
const MIN_GROUP = 5;
const TOP = 10;
const TOP_ALL = 50;
/** Names that are an organisation's, or a stand-in for "no name", which some programs recorded as the author. */
const NOT_PEOPLE = new Set(["hackclub", "none", "null", "na"]);
/** A GitHub name recorded by this many Slack accounts is shared, so it names nobody. */
const SHARED_BY = 3;

const lower = (name: string) => name.toLowerCase();
const round = (hours: number) => Math.round(hours * 100) / 100;
const add = (counts: Map<string, number>, key: string, by = 1) => counts.set(key, (counts.get(key) ?? 0) + by);

function mostCommon(counts: Map<string, number>): string | undefined {
  let best: string | undefined;
  let most = 0;
  for (const [key, n] of counts) {
    if (n > most) {
      best = key;
      most = n;
    }
  }
  return best;
}

export interface PeopleBuild {
  people: PersonRow[];
  ships: ShipRow[];
  /** Short lists: everywhere, by program and by country. */
  top: (typeof schema.topShippers.$inferInsert)[];
}

export function buildPeople(all: Slim[]): PeopleBuild {
  // Which Slack accounts recorded each GitHub name, to find shared names and each name's owner.
  const accounts = new Map<string, Set<string>>();
  const owners = new Map<string, Map<string, number>>();
  for (const s of all) {
    if (!s.recorded || !s.slack) continue;
    const h = lower(s.recorded);
    (accounts.get(h) ?? accounts.set(h, new Set()).get(h)!).add(s.slack);
    const mine = owners.get(h) ?? owners.set(h, new Map()).get(h)!;
    add(mine, s.slack);
  }
  const usable = (h: string) => !NOT_PEOPLE.has(h) && (accounts.get(h)?.size ?? 0) < SHARED_BY;

  const groups = new Map<string, Slim[]>();
  for (const s of all) {
    let key: string | null = null;
    if (s.slack) key = `slack:${s.slack}`;
    else if (s.recorded && usable(lower(s.recorded))) {
      const owner = mostCommon(owners.get(lower(s.recorded)) ?? new Map());
      key = owner ? `slack:${owner}` : `github:${lower(s.recorded)}`;
    }
    if (!key) continue;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(s);
  }

  interface Person {
    key: string;
    slug: string;
    handle: string;
    otherHandles: string[];
    displayName: string | null;
    ships: Slim[];
    hours: number;
    programs: Set<string>;
    country: string | null;
  }

  const found: Person[] = [];
  for (const [key, ships] of groups) {
    const handles = new Map<string, number>();
    const spelled = new Map<string, string>();
    for (const s of ships) {
      if (!s.recorded || !usable(lower(s.recorded))) continue;
      add(handles, lower(s.recorded));
      if (!spelled.has(lower(s.recorded))) spelled.set(lower(s.recorded), s.recorded);
    }
    const primary = mostCommon(handles);
    if (!primary) continue;

    const names = new Map<string, number>();
    const countries = new Map<string, number>();
    for (const s of ships) {
      if (s.display) add(names, s.display);
      if (s.country !== "??") add(countries, s.country);
    }
    found.push({
      key,
      slug: primary,
      handle: spelled.get(primary)!,
      otherHandles: [...handles.keys()].filter((h) => h !== primary).map((h) => spelled.get(h)!),
      displayName: mostCommon(names) ?? null,
      ships,
      hours: ships.reduce((sum, s) => sum + s.hours, 0),
      programs: new Set(ships.map((s) => s.program)),
      country: mostCommon(countries) ?? null,
    });
  }

  // Two Slack accounts can record the same GitHub name. The one with more ships keeps the address,
  // and the other gets a number after it.
  found.sort((a, b) => b.ships.length - a.ships.length || a.slug.localeCompare(b.slug));
  const taken = new Set<string>();
  for (const person of found) {
    const base = person.slug;
    for (let n = 2; taken.has(person.slug); n++) person.slug = `${base}-${n}`;
    taken.add(person.slug);
  }

  const people: PersonRow[] = found.map((p) => {
    const dates = p.ships.map((s) => s.at).filter((d): d is string => d !== null).sort();
    return {
      slug: p.slug,
      handle: p.handle,
      otherHandles: p.otherHandles,
      displayName: p.displayName,
      ships: p.ships.length,
      hours: round(p.hours),
      programs: p.programs.size,
      stars: p.ships.reduce((sum, s) => sum + s.stars, 0),
      country: p.country,
      firstApproved: dates[0] ?? null,
      lastApproved: dates.at(-1) ?? null,
    };
  });

  // Every ship is kept, for the ship search. Only those of someone with a page point at a person.
  const slugOf = new Map<string, string>();
  for (const p of found) for (const s of p.ships) slugOf.set(s.id, p.slug);
  const ships: ShipRow[] = [...new Map(all.map((s) => [s.id, s])).values()].map((s) => ({
    shipId: s.id,
    personSlug: slugOf.get(s.id) ?? null,
    program: s.program,
    name: s.name,
    demoUrl: s.demo,
    codeUrl: s.code,
    hours: round(s.hours),
    shipsHours: s.shipsHours,
    approvedAt: s.at,
    stars: s.stars,
    country: s.country,
    handleRecorded: s.recorded !== null,
    topics: s.topics,
  }));

  // Short lists. Each person counts once per list, with the ships and hours they have in that scope.
  const top: (typeof schema.topShippers.$inferInsert)[] = [];
  const rank = (
    scope: "all" | "program" | "country",
    key: string,
    rows: { person: Person; ships: number; hours: number; programs: number }[],
    limit: number,
  ) => {
    const ranked = rows
      .filter((r) => r.hours > 0)
      .sort((a, b) => b.hours - a.hours || b.ships - a.ships || a.person.slug.localeCompare(b.person.slug));
    if (ranked.length < MIN_GROUP) return;
    ranked.slice(0, limit).forEach((r, i) =>
      top.push({
        scope,
        key,
        rank: i + 1,
        slug: r.person.slug,
        handle: r.person.handle,
        ships: r.ships,
        hours: round(r.hours),
        programs: r.programs,
      }),
    );
  };

  rank(
    "all",
    "",
    found.map((person) => ({ person, ships: person.ships.length, hours: person.hours, programs: person.programs.size })),
    TOP_ALL,
  );

  const byProgram = new Map<string, Map<Person, { ships: number; hours: number }>>();
  const byCountry = new Map<string, Map<Person, { ships: number; hours: number; programs: Set<string> }>>();
  for (const person of found) {
    for (const s of person.ships) {
      const inProgram = byProgram.get(s.program) ?? byProgram.set(s.program, new Map()).get(s.program)!;
      const a = inProgram.get(person) ?? inProgram.set(person, { ships: 0, hours: 0 }).get(person)!;
      a.ships += 1;
      a.hours += s.hours;
      if (s.country === "??") continue;
      const inCountry = byCountry.get(s.country) ?? byCountry.set(s.country, new Map()).get(s.country)!;
      const c = inCountry.get(person) ?? inCountry.set(person, { ships: 0, hours: 0, programs: new Set() }).get(person)!;
      c.ships += 1;
      c.hours += s.hours;
      c.programs.add(s.program);
    }
  }
  for (const [program, rows] of byProgram) {
    rank(
      "program",
      program,
      [...rows].map(([person, v]) => ({ person, ...v, programs: 1 })),
      TOP,
    );
  }
  for (const [country, rows] of byCountry) {
    rank(
      "country",
      country,
      [...rows].map(([person, v]) => ({ person, ships: v.ships, hours: v.hours, programs: v.programs.size })),
      TOP,
    );
  }

  return { people, ships, top };
}
