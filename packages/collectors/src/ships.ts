// Loads every approved ship from the bulk export. It keeps totals, the people pages (every ship of
// each person with a GitHub name the program recorded) and the short lists of top shippers.
//
// Shipper totals come from the API's own counts. For overlaps, retention and first-time shippers,
// which the API does not offer, people are told apart by Slack id or else GitHub username, in
// memory only. That finds fewer people than the API does, so those figures are approximate.
import { db, getMeta, repoKey, schema } from "@moneta/db";
import { and, eq, isNotNull } from "drizzle-orm";
import { buildPeople, type Slim } from "./people.ts";
import { allShips, checkSize, shipperTimelines, shipsJson, type Timeline } from "./ships-api.ts";
import { insertAll, saveMeta } from "./util.ts";

/** Overlaps and flows smaller than this are dropped, so no total points at a few people. */
const MIN_GROUP = 5;

interface Ship {
  id: string;
  name: string | null;
  description: string | null;
  demo_url: string | null;
  program: { id: string; name: string } | null;
  code_url: string | null;
  canonical_code_url: string | null;
  author: {
    slack_id: string | null;
    display_name: string | null;
    github_username: string | null;
    github_username_source: string | null;
  } | null;
  country: { code: string | null; name: string | null } | null;
  hours: number | null;
  /** Not from Ships: its own figure, set where `hours` was raised by `addStardance`. */
  ships_hours?: number;
  github_stars: number | null;
  approved_at: string | null;
}

interface Total {
  ships: number;
  hours: number;
  people: Set<number>;
}

const total = (): Total => ({ ships: 0, hours: 0, people: new Set() });

function add(map: Map<string, Total>, key: string, hours: number, person: number | undefined) {
  let row = map.get(key);
  if (!row) map.set(key, (row = total()));
  row.ships += 1;
  row.hours += hours;
  if (person !== undefined) row.people.add(person);
}

const round = (hours: number) => Math.round(hours * 100) / 100;

const HOSTS = ["github.com", "gitlab.com", "codeberg.org", "huggingface.co", "scratch.mit.edu", "replit.com", "onshape.com"];

function codeHost(url: string | null) {
  if (!url) return "no code link";
  const host = url.replace(/^https?:\/\//, "").split("/")[0]!.replace(/^www\./, "").toLowerCase();
  return HOSTS.find((known) => host === known || host.endsWith(`.${known}`)) ?? "other";
}

const DEMOS = ["github.io", "github.com", "vercel.app", "netlify.app", "itch.io", "youtube.com", "youtu.be", "pages.dev", "onrender.com", "replit.app", "hackclub.app"];

function demoHost(url: string | null) {
  if (!url) return "no demo link";
  const host = url.replace(/^https?:\/\//, "").split("/")[0]!.replace(/^www\./, "").toLowerCase();
  const known = DEMOS.find((d) => host === d || host.endsWith(`.${d}`));
  return known === "youtu.be" ? "youtube.com" : (known ?? "own domain or other");
}

// What a project is, guessed from words in its name and description. A project can be several.
const TOPICS: [string, RegExp][] = [
  ["Games", /\b(game|gaming|platformer|puzzle|rpg|roguelike|godot|unity|pygame|minecraft)\b/i],
  ["Websites", /\b(website|web ?page|webpage|portfolio|landing page|web ?app|site|html|css)\b/i],
  ["Bots", /\b(bot|discord|slack|telegram)\b/i],
  ["Mobile apps", /\b(android|ios app|iphone|mobile app|flutter|react native)\b/i],
  ["Tools and extensions", /\b(cli|command[- ]line|terminal|extension|plugin|vs ?code|tool|utility|script)\b/i],
  ["Electronics", /\b(pcb|keyboard|keypad|macropad|circuit|arduino|raspberry|pico|esp32|rp2040|sensor|robot|robotics|led|firmware|hackpad)\b/i],
  ["3D and CAD", /\b(cad|3d[- ]?print(ed|er|ing)?|stl|fusion ?360|onshape|enclosure|3d model)\b/i],
  ["AI", /\b(ai|a\.i\.|llm|gpt|machine learning|neural|chatbot)\b/i],
  ["Art and music", /\b(music|audio|synth|art|drawing|animation|pixel art|video)\b/i],
  ["Libraries and APIs", /\b(library|api|package|framework|sdk|npm|pypi)\b/i],
];

function topicsOf(ship: Ship) {
  const text = `${ship.name ?? ""} ${ship.description ?? ""}`;
  const found = TOPICS.filter(([, words]) => words.test(text)).map(([name]) => name);
  return found.length ? found : ["Something else"];
}

const STAR_MAX = [1, 2, 5, 10, 50, Infinity];
/** Counts an item under a key. */
function tally(map: Map<string, Map<string, number>>, key: string, item: string) {
  const row = map.get(key) ?? map.set(key, new Map()).get(key)!;
  row.set(item, (row.get(item) ?? 0) + 1);
}

/** Drops groups under MIN_GROUP people, biggest first. */
const counted = (row: Map<string, number> | undefined): schema.Counted =>
  [...(row ?? [])].filter(([, n]) => n >= MIN_GROUP).sort((a, b) => b[1] - a[1]);

/** 1, 2, 3, 4, 5 or more. */
const upToFive = (counts: Iterable<number>) => {
  const groups = [0, 0, 0, 0, 0];
  for (const n of counts) groups[Math.min(n, 5) - 1]! += 1;
  return groups;
};

const bucket = (hours: number | null) =>
  hours === null || hours <= 0 ? 0 : schema.HOUR_BUCKETS.findIndex((b) => hours < b.max);

/**
 * Ships often holds only part of a Stardance project: later ships are approved there and never reach
 * Ships. Where Stardance's own page shows more approved time on a repository, the newest record of
 * that repository gets the difference and keeps Ships' figure beside it. Only pages `logged` has read.
 */
async function addStardance(records: Ship[]) {
  const { loggedProjects } = schema;
  const pages = await db()
    .select({ repo: loggedProjects.repo, seconds: loggedProjects.approvedSeconds })
    .from(loggedProjects)
    .where(and(eq(loggedProjects.program, "stardance"), isNotNull(loggedProjects.approvedSeconds)));
  // A repository on two projects can't be told apart, so it stays as Ships has it.
  const approved = new Map<string, number>();
  const shared = new Set<string>();
  for (const { repo, seconds } of pages) {
    if (!repo) continue;
    if (approved.has(repo)) shared.add(repo);
    approved.set(repo, seconds! / 3600);
  }

  const byRepo = new Map<string, Ship[]>();
  for (const ship of records) {
    const repo = ship.program?.id === "stardance" ? repoKey(ship.code_url) : null;
    if (!repo || !approved.has(repo) || shared.has(repo)) continue;
    (byRepo.get(repo) ?? byRepo.set(repo, []).get(repo)!).push(ship);
  }
  let raised = 0;
  for (const [repo, mine] of byRepo) {
    const extra = approved.get(repo)! - mine.reduce((sum, ship) => sum + (ship.hours ?? 0), 0);
    if (extra <= 0.5) continue;
    const newest = mine.reduce((a, b) => ((b.approved_at ?? "") > (a.approved_at ?? "") ? b : a));
    newest.ships_hours = newest.hours ?? 0;
    newest.hours = round(newest.ships_hours + extra);
    raised += 1;
  }
  return raised;
}

export async function importShips() {
  const list = await shipsJson<{
    data: { id: string; name: string; shippers: number; first_approved_at: string | null; last_approved_at: string | null }[];
  }>("/programs");
  const names = new Map(list.data.map((p) => [p.id, p]));
  const official = await shipsJson<{
    data: { totals: { ships: number; hours: number; shippers: number }; countries: { code: string | null; shippers: number }[] };
  }>("/stats");
  const countryShippers = new Map(official.data.countries.map((c) => [c.code ?? "??", c.shippers]));

  // A number stands in for each person while we count. The mapping is gone when the run ends.
  const people = new Map<string, number>();
  const firstMonth: string[] = [];
  /** person -> program -> first approval */
  const joined = new Map<number, Map<string, string>>();
  const activeMonths = new Map<number, Set<string>>();

  const cube = new Map<string, Total>();
  const days = new Map<string, Total>();
  const programCountry = new Map<string, Total>();
  const program = new Map<string, Total>();
  const countryTotal = new Map<string, Total>();
  const month = new Map<string, Total>();
  const all = total();
  const countryName = new Map<string, string>();
  const countryPrograms = new Map<string, Set<string>>();
  const stats = new Map<string, { stars: number; buckets: number[]; hosts: Record<string, number> }>();
  const detail = new Map<string, schema.ProgramDetail>();
  const detailFor = (id: string) => {
    let d = detail.get(id);
    if (!d) {
      const none = [0, 0, 0, 0, 0];
      detail.set(id, (d = { months: {}, topics: {}, demoHosts: {}, starBuckets: STAR_MAX.map(() => 0), shipsPerShipper: none, programsPerShipper: none }));
    }
    return d;
  };
  const monthOf = (d: schema.ProgramDetail, m: string) =>
    (d.months[m] ??= { shippers: 0, newToHackClub: 0, fromElsewhere: 0, buckets: schema.HOUR_BUCKETS.map(() => 0), stars: 0 });
  /** person -> country -> ships, to say where a person mostly ships from */
  const homes = new Map<number, Map<string, number>>();
  const countryTopics = new Map<string, Map<string, number>>();
  const monthTopics = new Map<string, Map<string, number>>();
  /** program -> person -> ships there */
  const shipsBy = new Map<string, Map<number, number>>();
  let stars = 0;
  let named = 0;
  /** Every ship, kept small, for the people pages. */
  const slim: Slim[] = [];

  const { records, from } = await allShips<Ship>();
  checkSize(records.length, (await getMeta<{ rows: number }>("source:ships"))?.rows);
  // What was read, before anything is changed, to hold against Ships' own totals.
  const readHours = round(records.reduce((sum, ship) => sum + (ship.hours ?? 0), 0));
  // Before anything is added up, so every total agrees.
  const raised = await addStardance(records);

  for (const ship of records) {
    const id = ship.program?.id;
    if (!id) continue;
    if (!names.has(id)) names.set(id, { id, name: ship.program!.name, shippers: 0, first_approved_at: null, last_approved_at: null });

    const identity = ship.author?.slack_id ?? ship.author?.github_username?.toLowerCase();
    let person: number | undefined;
    if (identity) {
      person = people.get(identity);
      if (person === undefined) people.set(identity, (person = people.size));
    }

    const hours = ship.hours ?? 0;
    const code = ship.country?.code ?? "??";
    countryName.set(code, ship.country?.code ? (ship.country.name ?? code) : "Unknown");

    // A handle taken from the repository's address is its owner, who isn't always the author, so
    // only a handle the program recorded counts as the author's.
    const recorded = ship.author?.github_username_source === "airtable" ? (ship.author.github_username ?? null) : null;
    if (recorded) named += 1;
    slim.push({
      id: ship.id,
      program: id,
      name: ship.name ?? "Untitled",
      demo: ship.demo_url,
      code: ship.code_url,
      hours,
      shipsHours: ship.ships_hours ?? null,
      at: ship.approved_at?.slice(0, 10) ?? null,
      stars: ship.github_stars ?? 0,
      country: code,
      slack: ship.author?.slack_id ?? null,
      recorded,
      display: ship.author?.display_name ?? null,
      topics: topicsOf(ship),
    });

    add(program, id, hours, person);
    add(programCountry, `${id}|${code}`, hours, undefined);
    add(countryTotal, code, hours, person);
    all.ships += 1;
    all.hours += hours;
    if (person !== undefined) all.people.add(person);
    (countryPrograms.get(code) ?? countryPrograms.set(code, new Set()).get(code)!).add(id);

    let s = stats.get(id);
    if (!s) stats.set(id, (s = { stars: 0, buckets: schema.HOUR_BUCKETS.map(() => 0), hosts: {} }));
    s.stars += ship.github_stars ?? 0;
    stars += ship.github_stars ?? 0;
    s.buckets[bucket(ship.hours)]! += 1;
    const host = codeHost(ship.canonical_code_url ?? ship.code_url);
    s.hosts[host] = (s.hosts[host] ?? 0) + 1;

    const d = detailFor(id);
    for (const topic of topicsOf(ship)) {
      d.topics[topic] = (d.topics[topic] ?? 0) + 1;
      if (code !== "??") tally(countryTopics, code, topic);
    }
    if (person !== undefined && code !== "??") {
      const mine = homes.get(person) ?? homes.set(person, new Map()).get(person)!;
      mine.set(code, (mine.get(code) ?? 0) + 1);
    }
    const demo = demoHost(ship.demo_url);
    d.demoHosts[demo] = (d.demoHosts[demo] ?? 0) + 1;
    d.starBuckets[STAR_MAX.findIndex((max) => (ship.github_stars ?? 0) < max)]! += 1;
    if (person !== undefined) {
      const mine = shipsBy.get(id) ?? shipsBy.set(id, new Map()).get(id)!;
      mine.set(person, (mine.get(person) ?? 0) + 1);
    }

    const at = ship.approved_at?.slice(0, 10);
    if (!at) continue;
    const m = `${at.slice(0, 7)}-01`;
    const inMonth = monthOf(d, m);
    for (const topic of topicsOf(ship)) tally(monthTopics, m, topic);
    inMonth.buckets[bucket(ship.hours)]! += 1;
    inMonth.stars += ship.github_stars ?? 0;
    add(cube, `${id}|${m}|${code}`, hours, undefined);
    add(days, `${id}|${at}`, hours, person);
    add(month, m, hours, person);
    if (person === undefined) continue;
    if (!firstMonth[person] || m < firstMonth[person]!) firstMonth[person] = m;
    const mine = joined.get(person) ?? joined.set(person, new Map()).get(person)!;
    if (!mine.has(id) || at < mine.get(id)!) mine.set(id, at);
    (activeMonths.get(person) ?? activeMonths.set(person, new Set()).get(person)!).add(m);
  }

  if (all.ships === 0) throw new Error("the export was empty");

  // For each program: was a shipper's first ship there also their first ever?
  for (const mine of joined.values()) {
    const ordered = [...mine].sort((a, b) => a[1].localeCompare(b[1]));
    for (const [i, [id, at]] of ordered.entries()) {
      const inMonth = monthOf(detailFor(id), `${at.slice(0, 7)}-01`);
      if (i === 0) inMonth.newToHackClub += 1;
      else inMonth.fromElsewhere += 1;
    }
  }
  for (const [id, persons] of shipsBy) {
    const d = detailFor(id);
    d.shipsPerShipper = upToFive(persons.values());
    d.programsPerShipper = upToFive([...persons.keys()].flatMap((person) => joined.get(person)?.size ?? []));
  }

  // Where people go from one program to the next, overall and by country.
  const nextOf = new Map<string, Map<string, number>>();
  const previousOf = new Map<string, Map<string, number>>();
  const countriesOf = new Map<string, Map<string, number>>();
  const nextByCountry = new Map<string, Map<string, number>>();
  const peopleIn = new Map<string, number>();
  const movedOn = new Map<string, number>();
  const starters = new Map<string, number>();
  const stayed = new Map<string, number>();
  const newIn = new Map<string, Map<string, number>>();
  const fromCountry = new Map<
    string,
    { people: number; sizes: number[]; programs: Map<string, number>; starts: Map<string, number>; moves: Map<string, number> }
  >();
  const one = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);

  for (const [person, mine] of joined) {
    const ordered = [...mine].sort((a, b) => a[1].localeCompare(b[1])).map(([id]) => id);
    const home = [...(homes.get(person) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0];
    one(starters, ordered[0]!);
    if (ordered.length > 1) one(stayed, ordered[0]!);
    const began = firstMonth[person];
    if (home && began) tally(newIn, home, `${began.slice(0, 4)} Q${Math.floor((Number(began.slice(5, 7)) - 1) / 3) + 1}`);
    let country = home ? fromCountry.get(home) : undefined;
    if (home && !country) fromCountry.set(home, (country = { people: 0, sizes: [], programs: new Map(), starts: new Map(), moves: new Map() }));
    if (country) {
      country.people += 1;
      country.sizes.push(ordered.length);
      one(country.starts, ordered[0]!);
    }
    for (const [i, id] of ordered.entries()) {
      const next = ordered[i + 1];
      one(peopleIn, id);
      if (home) tally(countriesOf, id, home);
      if (country) one(country.programs, id);
      if (!next) continue;
      one(movedOn, id);
      tally(nextOf, id, next);
      tally(previousOf, next, id);
      if (home) tally(nextByCountry, `${id}|${home}`, next);
      if (country) one(country.moves, `${id}|${next}`);
    }
  }
  for (const [id, people] of peopleIn) {
    if (people < MIN_GROUP) continue;
    const byCountry: Record<string, schema.Counted> = {};
    for (const [code] of counted(countriesOf.get(id))) {
      const list = counted(nextByCountry.get(`${id}|${code}`));
      if (list.length) byCountry[code] = list.slice(0, 8);
    }
    const moved = movedOn.get(id) ?? 0;
    detailFor(id).movement = {
      people,
      movedOn: moved >= MIN_GROUP ? moved : null,
      next: counted(nextOf.get(id)).slice(0, 30),
      previous: counted(previousOf.get(id)).slice(0, 30),
      countries: counted(countriesOf.get(id)),
      starters: (starters.get(id) ?? 0) >= MIN_GROUP ? starters.get(id)! : null,
      stayed: (stayed.get(id) ?? 0) >= MIN_GROUP ? stayed.get(id)! : null,
      nextByCountry: byCountry,
    };
  }
  const countryDetail = new Map<string, schema.CountryDetail>();
  for (const [code, c] of fromCountry) {
    if (c.people < MIN_GROUP) continue;
    countryDetail.set(code, {
      people: c.people,
      perShipper: upToFive(c.sizes),
      programs: counted(c.programs),
      starts: counted(c.starts),
      moves: counted(c.moves)
        .slice(0, 40)
        .map(([key, n]) => {
          const [from, to] = key.split("|");
          return [from!, to!, n];
        }),
      topics: Object.fromEntries(countryTopics.get(code) ?? []),
      newByQuarter: Object.fromEntries(counted(newIn.get(code)).sort((a, b) => a[0].localeCompare(b[0]))),
    });
  }

  // The API counts shippers per program and month properly, so take those from it.
  const byProgram = new Map<string, Ship[]>();
  for (const ship of records) {
    if (ship.program) (byProgram.get(ship.program.id) ?? byProgram.set(ship.program.id, []).get(ship.program.id)!).push(ship);
  }
  const { timelines, asked } = await shipperTimelines(byProgram, (await getMeta<Record<string, Timeline>>("ships:timelines")) ?? {});
  for (const [id, timeline] of Object.entries(timelines)) {
    for (const [m, shippers] of Object.entries(timeline.months)) monthOf(detailFor(id), m).shippers = shippers;
  }

  // Pairs of programs that share people, and the step from a first program to a second one.
  const overlap = new Map<string, number>();
  const flow = new Map<string, number>();
  const perShipper = [0, 0, 0, 0, 0];
  for (const mine of joined.values()) {
    perShipper[Math.min(mine.size, 5) - 1]! += 1;
    const ordered = [...mine].sort((a, b) => a[1].localeCompare(b[1])).map(([id]) => id);
    if (ordered.length > 1) {
      const key = `${ordered[0]}|${ordered[1]}`;
      flow.set(key, (flow.get(key) ?? 0) + 1);
    }
    for (const a of ordered) {
      for (const b of ordered) {
        if (a !== b) overlap.set(`${a}|${b}`, (overlap.get(`${a}|${b}`) ?? 0) + 1);
      }
    }
  }

  // Quarterly cohorts: of the people who first shipped in a quarter, how many shipped again later.
  const quarter = (m: string) => (Number(m.slice(0, 4)) - 2000) * 4 + Math.floor((Number(m.slice(5, 7)) - 1) / 3);
  const cohorts = new Map<number, number[]>();
  for (const [person, months] of activeMonths) {
    const start = quarter(firstMonth[person]!);
    const counts = cohorts.get(start) ?? cohorts.set(start, []).get(start)!;
    for (const offset of new Set([...months].map((m) => quarter(m) - start))) counts[offset] = (counts[offset] ?? 0) + 1;
  }
  const newest = Math.max(...[...month.keys()].map(quarter));
  const cohortRows = [...cohorts]
    .sort((a, b) => a[0] - b[0])
    .map(([start, counts]) => ({
      quarter: `${2000 + Math.floor(start / 4)} Q${(start % 4) + 1}`,
      active: Array.from({ length: newest - start + 1 }, (_, i) => counts[i] ?? 0),
    }));

  await db().transaction(async (tx) => {
    const ids = new Map<string, number>();
    for (const p of names.values()) {
      if (!program.has(p.id)) continue;
      const values = {
        name: p.name,
        shipsId: p.id,
        firstApproved: p.first_approved_at?.slice(0, 10) ?? null,
        lastApproved: p.last_approved_at?.slice(0, 10) ?? null,
      };
      const [row] = await tx
        .insert(schema.programs)
        .values({ slug: p.id, ...values })
        .onConflictDoUpdate({ target: schema.programs.slug, set: values })
        .returning({ id: schema.programs.id });
      ids.set(p.id, row!.id);
    }

    for (const table of [
      schema.activityDaily,
      schema.shipCube,
      schema.programCountries,
      schema.programStats,
      schema.programOverlap,
      schema.programFlow,
      schema.countries,
      schema.platformMonths,
      schema.topShippers,
      schema.ships,
      schema.people,
    ]) {
      await tx.delete(table);
    }

    await insertAll(
      [...days].map(([key, v]) => {
        const [id, date] = key.split("|");
        return { programId: ids.get(id!)!, date: date!, ships: v.ships, hours: round(v.hours), shippers: v.people.size };
      }),
      (rows) => tx.insert(schema.activityDaily).values(rows),
    );
    await insertAll(
      [...cube].map(([key, v]) => {
        const [id, m, country] = key.split("|");
        return { programId: ids.get(id!)!, month: m!, country: country!, ships: v.ships, hours: round(v.hours) };
      }),
      (rows) => tx.insert(schema.shipCube).values(rows),
    );
    await insertAll(
      [...programCountry].map(([key, v]) => {
        const [id, country] = key.split("|");
        return { programId: ids.get(id!)!, country: country!, ships: v.ships, hours: round(v.hours) };
      }),
      (rows) => tx.insert(schema.programCountries).values(rows),
    );
    await insertAll(
      [...program].map(([id, v]) => {
        const s = stats.get(id)!;
        return {
          programId: ids.get(id)!,
          shippers: names.get(id)!.shippers || v.people.size,
          stars: s.stars,
          hourBuckets: s.buckets,
          codeHosts: s.hosts,
          detail: detailFor(id),
        };
      }),
      (rows) => tx.insert(schema.programStats).values(rows),
    );

    const pairs = (map: Map<string, number>) =>
      [...map]
        .filter(([, n]) => n >= MIN_GROUP)
        .map(([key, n]) => {
          const [a, b] = key.split("|");
          return { a: ids.get(a!)!, b: ids.get(b!)!, n };
        });
    await insertAll(
      pairs(overlap).map(({ a, b, n }) => ({ programId: a, otherId: b, shared: n })),
      (rows) => tx.insert(schema.programOverlap).values(rows),
    );
    await insertAll(
      pairs(flow).map(({ a, b, n }) => ({ programId: a, nextId: b, shippers: n })),
      (rows) => tx.insert(schema.programFlow).values(rows),
    );

    await insertAll(
      [...countryTotal].map(([code, v]) => ({
        code,
        name: countryName.get(code)!,
        ships: v.ships,
        hours: round(v.hours),
        shippers: countryShippers.get(code) ?? v.people.size,
        programs: countryPrograms.get(code)!.size,
        detail: countryDetail.get(code) ?? null,
      })),
      (rows) => tx.insert(schema.countries).values(rows),
    );

    const built = buildPeople(slim);
    await insertAll(built.people, (rows) => tx.insert(schema.people).values(rows));
    await insertAll(
      built.ships.map(({ program, ...row }) => ({ ...row, programId: ids.get(program)! })),
      (rows) => tx.insert(schema.ships).values(rows),
    );
    await insertAll(built.top, (rows) => tx.insert(schema.topShippers).values(rows));

    const firstTime = new Map<string, number>();
    for (const m of firstMonth) if (m) firstTime.set(m, (firstTime.get(m) ?? 0) + 1);
    await insertAll(
      [...month].map(([m, v]) => ({ month: m, shippers: v.people.size, firstTime: firstTime.get(m) ?? 0 })),
      (rows) => tx.insert(schema.platformMonths).values(rows),
    );

    await saveMeta(tx, "totals", {
      ships: all.ships,
      hours: round(all.hours),
      shippers: official.data.totals.shippers,
      stars,
      programs: program.size,
      countries: [...countryTotal.keys()].filter((code) => code !== "??").length,
    });
    await saveMeta(tx, "programsPerShipper", perShipper);
    await saveMeta(tx, "shipperCoverage", { named, ships: all.ships });
    await saveMeta(tx, "cohorts", cohortRows);
    await saveMeta(tx, "topicsByMonth", Object.fromEntries([...monthTopics].map(([m, row]) => [m, Object.fromEntries(row)])));
    await saveMeta(tx, "ships:timelines", timelines);
    await saveMeta(tx, "source:ships", {
      url: from,
      rows: all.ships,
      raisedFromStardance: raised,
      // Ships counts its totals after each sync, so a small gap can be timing.
      check: { ships: records.length, hours: readHours, theirShips: official.data.totals.ships, theirHours: official.data.totals.hours },
    });
  });

  return `${all.ships} ships, ${program.size} programs, ${countryTotal.size} countries, author recorded on ${named}, ${raised} raised from Stardance, ${asked} timelines asked for`;
}
