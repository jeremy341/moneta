// The public read-only API. It reads only from our database, never from outside services. The
// website serves it under /api/v1, and `npm run api` serves the same app on its own.
import {
  API_SHIP_SORTS,
  apiShip,
  apiShips,
  apiShipTotals,
  apiTransactions,
  boardProgram,
  budgetCents,
  countryMonths,
  countryPrograms,
  countryRows,
  finesList,
  getProgram,
  groupProjects,
  HOUR_BUCKETS,
  INTERVALS,
  listLeaders,
  monthlyFines,
  monthlyMoney,
  moneyByType,
  peopleBoard,
  personBySlug,
  programCountryRows,
  programBalances,
  programEvents,
  programFlowRows,
  programOrg,
  programOverlapRows,
  programRows,
  programStatsRow,
  programTransfers,
  repoKey,
  shipSeries,
  shipsInRepos,
  siteCounts,
  sourceStatus,
  topFlows,
  totals,
  transactionTypes,
  type ApiProject,
  type ApiShip,
  type ProgramRow,
  type ShipFilter,
} from "@moneta/db";
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { downloads, refusal, requests, visitor } from "./limit.ts";
import { openapi } from "./openapi.ts";

export const LOOKUP_MAX = 2000;

class BadRequest extends Error {
  constructor(
    message: string,
    readonly param: string,
  ) {
    super(message);
  }
}

// Reading parameters. A value that makes no sense is refused, never quietly ignored.

const text = (c: Context, name: string, max = 200) => (c.req.query(name) ?? "").replaceAll("\0", "").trim().slice(0, max);

function whole(c: Context, name: string, fallback: number, max: number) {
  const value = text(c, name);
  if (!value) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > max) throw new BadRequest(`${name} must be a whole number from 1 to ${max}.`, name);
  return n;
}

function amount(c: Context, name: string) {
  const value = text(c, name);
  if (!value) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new BadRequest(`${name} must be a number of 0 or more.`, name);
  return n;
}

function oneOf<const T extends string>(c: Context, name: string, values: readonly T[], fallback: NoInfer<T>): T {
  const value = text(c, name);
  if (!value) return fallback;
  if (!values.includes(value as T)) throw new BadRequest(`${name} must be one of: ${values.join(", ")}.`, name);
  return value as T;
}

const day = (date: Date) => date.toISOString().slice(0, 10);

function date(c: Context, name: string) {
  const value = text(c, name);
  if (!value) return undefined;
  const parsed = new Date(`${value}T00:00:00Z`);
  // A day such as 2026-02-31 parses but comes back as another day.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || day(parsed) !== value) {
    throw new BadRequest(`${name} must be a date like 2026-03-01.`, name);
  }
  return value;
}

/** `from` and `to`, or `last` such as 30d, 6w, 3m or 1y counted back from today. */
function range(c: Context) {
  const from = date(c, "from");
  const to = date(c, "to");
  const last = text(c, "last", 8);
  if (!last) return { from, to };
  if (from) throw new BadRequest("Give either last or from, not both.", "last");
  const match = /^(\d{1,4})([dwmy])$/.exec(last);
  if (!match) throw new BadRequest("last must look like 30d, 6w, 3m or 1y.", "last");
  const n = Number(match[1]);
  const start = new Date();
  if (match[2] === "d") start.setUTCDate(start.getUTCDate() - n);
  if (match[2] === "w") start.setUTCDate(start.getUTCDate() - n * 7);
  if (match[2] === "m") start.setUTCMonth(start.getUTCMonth() - n);
  if (match[2] === "y") start.setUTCFullYear(start.getUTCFullYear() - n);
  return { from: day(start), to };
}

function country(c: Context) {
  const value = text(c, "country", 8).toUpperCase();
  if (value && !/^[A-Z]{2}$/.test(value)) throw new BadRequest("country must be a two letter code such as US.", "country");
  return value || undefined;
}

/** A program by our address or by its Ships id. Undefined when none was asked for. */
async function programNamed(name: string) {
  if (!name) return undefined;
  const program = (await boardProgram({ slug: name })) ?? (await boardProgram({ shipsId: name }));
  if (!program) throw new BadRequest(`No program called "${name}". See /programs.`, "program");
  return program;
}

async function shipFilter(c: Context): Promise<ShipFilter> {
  return {
    ...range(c),
    q: text(c, "q") || undefined,
    programId: (await programNamed(text(c, "program", 100)))?.id,
    country: country(c),
    person: text(c, "person", 100).toLowerCase() || undefined,
    minHours: amount(c, "min_hours"),
    maxHours: amount(c, "max_hours"),
  };
}

// How records look in answers: snake_case, and null where we have nothing.

const person = (s: ApiShip) =>
  s.personSlug
    ? { slug: s.personSlug, github_username: s.personHandle, display_name: s.personName, url: `/people/${encodeURIComponent(s.personSlug)}` }
    : null;
const program = (s: ApiShip) => ({ slug: s.programSlug, name: s.programName, ships_id: s.shipsProgramId });

const ship = (s: ApiShip) => ({
  id: s.id,
  name: s.name,
  program: program(s),
  person: person(s),
  hours: s.hours,
  ships_hours: s.shipsHours,
  approved_at: s.approvedAt,
  github_stars: s.stars,
  country: s.country === "??" ? null : s.country,
  code_url: s.codeUrl,
  demo_url: s.demoUrl,
});

const project = (p: ApiProject) => ({
  name: p.latest.name,
  part: p.part || null,
  repo: repoKey(p.latest.codeUrl),
  program: program(p.latest),
  person: person(p.latest),
  hours: p.hours,
  approvals: p.history.length,
  first_approved: p.firstApproved,
  last_approved: p.lastApproved,
  github_stars: p.stars,
  code_url: p.latest.codeUrl,
  demo_url: p.latest.demoUrl,
  history: p.history.map((h) => ({ ship_id: h.shipId, approved_at: h.approvedAt, hours: h.hours, total: h.total })),
});

const money = (cents: number | null, label: "actual" | "estimate", source: string) =>
  cents === null ? null : { cents, currency: "USD", label, source };
const FROM_HCB = "HCB organization matched to the program by name";

const programSummary = (p: ProgramRow) => ({
  slug: p.slug,
  name: p.name,
  ships_id: p.shipsId,
  status: p.status,
  description: p.description,
  website: p.website,
  slack_channel: p.slackChannel,
  opens: p.opens,
  deadline: p.deadline,
  ends_at: p.endsAt,
  first_approved: p.firstApproved,
  last_approved: p.lastApproved,
  ships: p.ships,
  hours: p.hours,
  shippers: p.shippers,
  countries: p.countries,
  github_stars: p.stars,
  money: {
    budget: money(p.budgetCents, "estimate", "Approved hours × $8.50"),
    spent: money(p.spentCents, "actual", FROM_HCB),
    raised: money(p.raisedCents, "actual", FROM_HCB),
    balance: money(p.balanceCents, "actual", FROM_HCB),
    fines: money(p.fineCents, "actual", "Fines charged minus fines returned, from HCB"),
    cost_per_hour: money(p.costPerHourCents, "estimate", "Money spent ÷ approved hours"),
    cost_per_ship: money(p.costPerShipCents, "estimate", "Money spent ÷ ships"),
  },
});

/** The one program in the address, or a 404. */
async function found(c: Context) {
  const slug = c.req.param("slug")!;
  const row = (await programRows()).find((p) => p.slug === slug || p.shipsId === slug);
  return row ?? null;
}

const missing = (c: Context, what: string) => c.json({ error: { code: "not_found", message: `No ${what} here.`, param: null } }, 404);

const csvCell = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return "";
  // A spreadsheet would run text that starts like a formula.
  const cell = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return /[",\n\r]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
};

/** Whoever serves the app passes the address of the connection. */
type Env = { Bindings: { ip?: string } };

const limited =
  (count: typeof requests): MiddlewareHandler<Env> =>
  async (c, next) => {
    const result = count(visitor(c.req.header("x-forwarded-for"), c.env?.ip));
    for (const [name, value] of Object.entries(result.headers)) c.header(name, value);
    if (!result.allowed) return c.json(refusal(result.reset), 429);
    await next();
  };

export const app = new Hono<Env>().basePath("/api/v1");

app.use(
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    exposeHeaders: ["x-ratelimit-limit", "x-ratelimit-remaining", "x-ratelimit-reset", "retry-after"],
  }),
);
app.use(async (c, next) => {
  await next();
  c.header("x-robots-tag", "noindex");
  // Data only changes when the collectors run.
  if (c.req.method === "GET" && c.res.ok) c.header("cache-control", "public, max-age=300");
});

app.use(limited(requests));

app.onError((error, c) => {
  if (error instanceof BadRequest) return c.json({ error: { code: "invalid_request", message: error.message, param: error.param } }, 400);
  console.error(error);
  return c.json({ error: { code: "internal_error", message: "Something went wrong on our side.", param: null } }, 500);
});
app.notFound((c) => missing(c, "endpoint"));

app.get("/openapi.json", (c) => c.json(openapi));
app.get("/health", (c) => c.json({ ok: true }));

// Ships.

app.get("/ships", async (c) => {
  const filter = await shipFilter(c);
  const limit = whole(c, "limit", 100, 1000);
  const page = whole(c, "page", 1, 1_000_000);
  const sort = oneOf(c, "sort", API_SHIP_SORTS, "newest");
  const [all, rows] = await Promise.all([apiShipTotals(filter), apiShips(filter, sort, limit, (page - 1) * limit)]);
  const pages = Math.max(1, Math.ceil(all.ships / limit));
  return c.json({
    data: rows.map(ship),
    totals: all,
    pagination: { page, limit, pages, next_page: page < pages ? page + 1 : null },
  });
});

// The whole result in one request, for spreadsheets and scripts.
app.get("/ships.ndjson", limited(downloads), async (c) => {
  const rows = await apiShips(await shipFilter(c), oneOf(c, "sort", API_SHIP_SORTS, "newest"));
  return c.body(rows.map((row) => `${JSON.stringify(ship(row))}\n`).join(""), 200, { "content-type": "application/x-ndjson; charset=utf-8" });
});

app.get("/ships.csv", limited(downloads), async (c) => {
  const rows = await apiShips(await shipFilter(c), oneOf(c, "sort", API_SHIP_SORTS, "newest"));
  const header = ["id", "name", "program", "github_username", "display_name", "hours", "ships_hours", "approved_at", "github_stars", "country", "code_url", "demo_url"];
  const lines = rows.map((s) =>
    [s.id, s.name, s.programSlug, s.personHandle, s.personName, s.hours, s.shipsHours, s.approvedAt, s.stars, s.country === "??" ? null : s.country, s.codeUrl, s.demoUrl]
      .map(csvCell)
      .join(","),
  );
  return c.body(`${[header.join(","), ...lines].join("\r\n")}\r\n`, 200, {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": 'attachment; filename="moneta-ships.csv"',
  });
});

app.get("/ships/:id", async (c) => {
  const row = await apiShip(c.req.param("id"));
  return row ? c.json({ data: ship(row) }) : missing(c, "ship");
});

// Projects: ships of the same project added together.

app.get("/projects", async (c) => {
  const filter = await shipFilter(c);
  const limit = whole(c, "limit", 100, 1000);
  const page = whole(c, "page", 1, 1_000_000);
  const sort = oneOf(c, "sort", ["hours", "approvals", "newest", "stars"], "hours");
  const all = groupProjects(await apiShips(filter, "oldest"));
  all.sort((a, b) => {
    const by =
      sort === "newest"
        ? (b.lastApproved ?? "").localeCompare(a.lastApproved ?? "")
        : sort === "approvals"
          ? b.history.length - a.history.length
          : b[sort] - a[sort];
    return by || b.hours - a.hours || a.latest.id.localeCompare(b.latest.id);
  });
  const pages = Math.max(1, Math.ceil(all.length / limit));
  return c.json({
    data: all.slice((page - 1) * limit, page * limit).map(project),
    totals: { projects: all.length, hours: Math.round(all.reduce((n, p) => n + p.hours, 0) * 100) / 100 },
    pagination: { page, limit, pages, next_page: page < pages ? page + 1 : null },
  });
});

async function lookup(c: Context, links: unknown) {
  if (!Array.isArray(links) || !links.length || !links.every((l) => typeof l === "string")) {
    throw new BadRequest("Give one or more code links, as code_url or code_urls.", "code_url");
  }
  if (links.length > LOOKUP_MAX) throw new BadRequest(`At most ${LOOKUP_MAX} links at once.`, "code_urls");
  const asked = (links as string[]).map((url) => ({ url, repo: repoKey(url.replaceAll("\0", "")) }));
  const projects = groupProjects(await shipsInRepos([...new Set(asked.flatMap((a) => a.repo ?? []))]));
  const byRepo = new Map<string, ApiProject[]>();
  for (const p of projects) {
    const repo = repoKey(p.latest.codeUrl)!;
    byRepo.set(repo, [...(byRepo.get(repo) ?? []), p]);
  }
  return c.json({
    data: asked.map(({ url, repo }) => {
      const theirs = (repo && byRepo.get(repo)) || [];
      return {
        code_url: url,
        repo,
        found: theirs.length > 0,
        hours: Math.round(theirs.reduce((n, p) => n + p.hours, 0) * 100) / 100,
        programs: [...new Set(theirs.map((p) => p.latest.programSlug))],
        projects: theirs.sort((a, b) => b.hours - a.hours).map(project),
      };
    }),
  });
}

app.get("/projects/lookup", (c) => lookup(c, c.req.queries("code_url")));
// 2,000 long links fit well within this.
const smallBody = bodyLimit({
  maxSize: 512 * 1024,
  onError: (c) => c.json({ error: { code: "too_large", message: "The request is over 512 KB.", param: "code_urls" } }, 413),
});
app.post("/projects/lookup", smallBody, async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  return lookup(c, (body as { code_urls?: unknown } | null)?.code_urls);
});

// People. The same rules as the people pages: nothing Ships does not publish, and no short lists.

app.get("/people", async (c) => {
  const limit = whole(c, "limit", 100, 100);
  const board = await peopleBoard({
    q: text(c, "q", 80),
    programId: (await programNamed(text(c, "program", 100)))?.id,
    country: country(c),
    sort: oneOf(c, "sort", ["hours", "ships", "programs", "stars"], "hours"),
    page: whole(c, "page", 1, 1_000_000),
    size: limit,
  });
  return c.json({
    data: board.rows.map((r) => ({
      rank: r.rank,
      slug: r.slug,
      github_username: r.handle,
      display_name: r.displayName,
      hours: r.hours,
      ships: r.ships,
      programs: r.programs,
      github_stars: r.stars,
      country: r.country === "??" ? null : r.country,
      last_approved: r.lastApproved,
    })),
    totals: { ranked: board.group, matching: board.total },
    pagination: { page: board.page, limit, pages: board.pages, next_page: board.page < board.pages ? board.page + 1 : null },
  });
});

app.get("/people/:slug", async (c) => {
  const page = await personBySlug(c.req.param("slug"));
  if (!page) return missing(c, "person");
  const p = page.person;
  return c.json({
    data: {
      slug: p.slug,
      github_username: p.handle,
      other_github_usernames: p.otherHandles,
      display_name: p.displayName,
      country: p.country === "??" ? null : p.country,
      hours: p.hours,
      ships: p.ships,
      programs: p.programs,
      github_stars: p.stars,
      first_approved: p.firstApproved,
      last_approved: p.lastApproved,
      rank: page.place && { rank: page.place.rank, of: page.place.of, by_ships: page.place.byShips, by_stars: page.place.byStars },
      country_rank: page.countryPlace,
      by_program: page.byProgram,
      by_month: page.byMonth,
      projects: page.projects.map((x) => ({
        name: x.name,
        part: x.part || null,
        program: { slug: x.programSlug, name: x.programName },
        hours: x.hours,
        approved_at: x.approvedAt,
        github_stars: x.stars,
        code_url: x.codeUrl,
        demo_url: x.demoUrl,
        /** Time the program's own site logs, which is not approved time. */
        logged: x.logged,
        /** Set where `hours` counts more than Ships holds. */
        counted: x.counted && { ships_hours: x.counted.shipsHours, url: x.counted.url },
        history: x.history.map((h) => ({ ship_id: h.shipId, approved_at: h.approvedAt, hours: h.hours, total: h.total })),
      })),
    },
  });
});

app.get("/leaders", async (c) => {
  const by = oneOf(c, "by", ["program", "country"], "program");
  const rows = await listLeaders(by);
  return c.json({
    data: rows.map((r) => ({
      ...(by === "program" ? { program: { slug: r.programSlug, name: r.programName } } : { country: r.key }),
      person: { slug: r.slug, github_username: r.handle, display_name: r.displayName },
      hours: r.hours,
    })),
  });
});

// Programs. Every program we know, with or without a start date.

app.get("/programs", async (c) => {
  const q = text(c, "q").toLowerCase();
  const activeSince = date(c, "active_since");
  const hasShips = oneOf(c, "has_ships", ["true", "false", ""], "");
  const sort = oneOf(c, "sort", ["name", "ships", "hours", "newest"], "name");
  const rows = (await programRows()).filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q) || p.slug.includes(q)) &&
      (!activeSince || (p.lastApproved ?? "") >= activeSince) &&
      (!hasShips || (hasShips === "true") === !!p.ships),
  );
  if (sort === "ships" || sort === "hours") rows.sort((a, b) => (b[sort] ?? 0) - (a[sort] ?? 0));
  if (sort === "newest") rows.sort((a, b) => (b.firstApproved ?? "").localeCompare(a.firstApproved ?? ""));
  return c.json({ data: rows.map(programSummary), totals: { programs: rows.length } });
});

app.get("/programs/:slug", async (c) => {
  const row = await found(c);
  if (!row) return missing(c, "program");
  const [detail, stats] = await Promise.all([getProgram(row.slug), programStatsRow(row.id)]);
  const { payout, remainder, advertisedRate } = detail!.money;
  const summary = programSummary(row);
  return c.json({
    data: {
      ...summary,
      money: { ...summary.money, advertised_rate: advertisedRate, payout, remainder },
      hour_buckets: stats ? HOUR_BUCKETS.map((b, i) => ({ label: b.label, ships: stats.hourBuckets[i] ?? 0 })) : [],
      code_hosts: stats?.codeHosts ?? {},
    },
  });
});

app.get("/programs/:slug/activity", async (c) => {
  const row = await found(c);
  if (!row) return missing(c, "program");
  const [months, countries, money] = await Promise.all([countryMonths(row.id), programCountryRows(row.id), monthlyMoney(row.id)]);
  // Months are added up over countries, so small countries cannot be singled out here.
  const ships = new Map<string, { ships: number; hours: number }>();
  for (const m of months) {
    const month = ships.get(m.month) ?? ships.set(m.month, { ships: 0, hours: 0 }).get(m.month)!;
    month.ships += m.ships;
    month.hours = Math.round((month.hours + m.hours) * 100) / 100;
  }
  return c.json({
    data: {
      months: [...ships].map(([month, value]) => ({ month, ...value })),
      countries,
      money: money.map((m) => ({ month: m.month, in_cents: m.in, out_cents: m.out, label: "actual" })),
    },
  });
});

app.get("/programs/:slug/money", async (c) => {
  const row = await found(c);
  if (!row) return missing(c, "program");
  const [months, types, transfers, fineMonths, org, balances] = await Promise.all([
    monthlyMoney(row.id),
    moneyByType(row.id),
    programTransfers(row.id),
    monthlyFines(row.id),
    programOrg(row.id),
    programBalances(row.id),
  ]);
  return c.json({
    data: {
      label: "actual",
      source: FROM_HCB,
      organization: org && { slug: org.slug, name: org.name, url: `https://hcb.hackclub.com/${org.slug}`, balance_cents: org.balanceCents, raised_cents: org.raisedCents },
      months: months.map((m) => ({ month: m.month, in_cents: m.in, out_cents: m.out })),
      by_type: types.map((t) => ({ type: t.type, in_cents: t.in, out_cents: t.out, lines: t.lines })),
      transfers: transfers.map((t) => ({ month: t.month, direction: t.direction, other: t.other, other_program: t.otherSlug, cents: t.cents, lines: t.lines })),
      fines: fineMonths.map((f) => ({ month: f.month, charged_cents: f.charged, returned_cents: f.returned })),
      balances: balances.map((b) => ({ date: b.date, balance_cents: b.balanceCents })),
    },
  });
});

app.get("/programs/:slug/flow", async (c) => {
  const row = await found(c);
  if (!row) return missing(c, "program");
  const [shared, flow] = await Promise.all([programOverlapRows(row.id), programFlowRows(row.id)]);
  return c.json({ data: { shared_shippers: shared, came_from: flow.from, went_to: flow.to } });
});

app.get("/compare", async (c) => {
  const names = text(c, "programs", 600).split(",").map((n) => n.trim()).filter(Boolean);
  if (names.length < 2 || names.length > 6) throw new BadRequest("programs must name 2 to 6 programs, separated by commas.", "programs");
  const all = await programRows();
  const rows = names.map((name) => {
    const row = all.find((p) => p.slug === name || p.shipsId === name);
    if (!row) throw new BadRequest(`No program called "${name}". See /programs.`, "programs");
    return row;
  });
  const series = await Promise.all(rows.map((p) => shipSeries("month", { programId: p.id })));
  return c.json({ data: rows.map((p, i) => ({ ...programSummary(p), months: series[i] })) });
});

// Countries.

app.get("/countries", async (c) => {
  const rows = await countryRows();
  return c.json({ data: rows.map(({ detail, ...row }) => row) });
});

app.get("/countries/:code", async (c) => {
  const code = c.req.param("code").toUpperCase();
  const row = (await countryRows()).find((x) => x.code === code && code !== "??");
  if (!row) return missing(c, "country");
  return c.json({ data: { ...row, by_program: await countryPrograms(code) } });
});

// Platform figures.

app.get("/stats", async (c) => {
  const [all, counts] = await Promise.all([totals(), siteCounts()]);
  return c.json({
    data: {
      ...all,
      budget: all && money(budgetCents(all.hours), "estimate", "Approved hours × $8.50"),
      transactions: counts.transactions,
      ships_read_on: counts.shipsAsOf,
      latest_transaction: counts.moneyAsOf,
    },
  });
});

app.get("/stats/timeseries", async (c) => {
  const interval = oneOf(c, "interval", INTERVALS, "month");
  const programId = (await programNamed(text(c, "program", 100)))?.id;
  return c.json({ data: await shipSeries(interval, { programId, ...range(c) }) });
});

app.get("/flows", async (c) => c.json({ data: await topFlows(whole(c, "limit", 20, 200)) }));

// Money and events.

app.get("/transactions", async (c) => {
  const { from, to } = range(c);
  const limit = whole(c, "limit", 100, 1000);
  const page = whole(c, "page", 1, 1_000_000);
  const types = await transactionTypes();
  const { total, rows } = await apiTransactions(
    {
      programId: (await programNamed(text(c, "program", 100)))?.id,
      direction: oneOf(c, "direction", ["in", "out", ""], "") || undefined,
      type: oneOf(c, "type", [...types, ""], "") || undefined,
      from,
      to,
    },
    limit,
    (page - 1) * limit,
  );
  const pages = Math.max(1, Math.ceil(total / limit));
  return c.json({
    data: rows.map((t) => ({ id: t.id, date: t.date, type: t.type, amount_cents: t.amountCents, label: "actual", program: t.program })),
    totals: { transactions: total },
    pagination: { page, limit, pages, next_page: page < pages ? page + 1 : null },
  });
});

app.get("/fines", async (c) => {
  const rows = await finesList((await programNamed(text(c, "program", 100)))?.id);
  return c.json({ data: rows.map((f) => ({ id: f.id, date: f.date, amount_cents: f.amountCents, label: "actual", program: f.slug })) });
});

app.get("/events", async (c) => {
  const rows = await programEvents((await programNamed(text(c, "program", 100)))?.id);
  return c.json({ data: rows.map((e) => ({ title: e.title, starts_at: e.startsAt, ends_at: e.endsAt, video: e.video, program: e.slug })) });
});

app.get("/status", async (c) => c.json({ data: await sourceStatus() }));
