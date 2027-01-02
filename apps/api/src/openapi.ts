// The description of the API that the docs page at /api is built from. Keep it in step with app.ts.

type Schema = Record<string, unknown>;

const str: Schema = { type: "string" };
const int: Schema = { type: "integer" };
const num: Schema = { type: "number" };
const day: Schema = { type: "string", format: "date" };
const maybe = (schema: Schema): Schema => ({ ...schema, type: [schema.type, "null"] });
const obj = (properties: Record<string, Schema>): Schema => ({ type: "object", properties });
const list = (items: Schema): Schema => ({ type: "array", items });
const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });

const query = (name: string, description: string, schema: Schema = str, example?: unknown) => ({
  name,
  in: "query",
  description,
  schema,
  ...(example === undefined ? {} : { example }),
});
const inPath = (name: string, description: string, example: string) => ({ name, in: "path", required: true, description, schema: str, example });
const pick = (...values: string[]): Schema => ({ type: "string", enum: values });

const program = query("program", "A program's address or Ships id.", str, "fallout");
const country = query("country", "Two letter country code.", str, "IN");
const dates = [
  query("from", "Approved on or after this day.", day),
  query("to", "Approved on or before this day.", day),
  query("last", "Approved in the last 30d, 6w, 3m or 1y. Use instead of from.", str, "3m"),
];
const shipFilters = [
  ...dates,
  program,
  country,
  query("person", "A person's address, as in /people/{slug}."),
  query("q", "Words in the project name or either link."),
  query("min_hours", "At least this many approved hours.", num),
  query("max_hours", "At most this many approved hours.", num),
];
const paging = (max: number) => [
  query("limit", `Records per page, up to ${max}. 100 unless you say.`, { ...int, minimum: 1, maximum: max, default: 100 }),
  query("page", "Which page, from 1.", { ...int, minimum: 1, default: 1 }),
];
const shipSort = query("sort", "Order of the records.", pick("newest", "oldest", "hours", "stars"));
const slug = inPath("slug", "A program's address or Ships id.", "fallout");

const answer = (data: Schema, extra: Record<string, Schema> = {}) => ({
  200: { description: "OK", content: { "application/json": { schema: obj({ data, ...extra }) } } },
});
const pageOf = (name: string, extra: Record<string, Schema> = {}) => answer(list(ref(name)), { pagination: ref("Pagination"), ...extra });
const file = (type: string) => ({ 200: { description: "OK", content: { [type]: { schema: str } } } });
const any: Schema = { type: "object", additionalProperties: true };

const get = (tag: string, summary: string, description: string, parameters: unknown[], responses: unknown) => ({
  get: { tags: [tag], summary, description, parameters, responses },
});

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "Moneta API",
    version: "1.0.0",
    description: `Every Hack Club YSWS program's ships, hours, people and money in one place. It is read only, needs no key and allows requests from any website.

## What it adds to the Ships API

- **Dates in one call.** \`last=3m\`, \`from\` and \`to\` on every ship list.
- **Bigger pages and whole files.** Up to 1,000 records a page, or everything matching as [CSV](/api/v1/ships.csv?last=30d) or NDJSON.
- **Projects, not only ships.** Ships keeps one record for each approval. \`/projects\` adds a project's records up and keeps the history.
- **Lookup by repository.** Up to 2,000 code links in one request.
- **Every program**, including those without a start date.
- **Money next to the programs**, from HCB.

## Rate limits

| Requests | Limit for one address |
| --- | --- |
| Everything | 60 a minute |
| Whole files: \`/ships.csv\`, \`/ships.ndjson\` and the site's CSV downloads | 10 an hour |

Every answer says where you stand in \`X-RateLimit-Limit\`, \`X-RateLimit-Remaining\` and \`X-RateLimit-Reset\` (seconds). Over the limit you get \`429\` with \`Retry-After\`. To read a lot, ask for 1,000 records a page or download a whole file instead of making many small calls.

## Answers

Results are in \`data\`, and missing values are \`null\`. Lists with pages have a \`pagination\` object with \`next_page\`. Money is in cents and says whether it is \`actual\`, \`published\` or an \`estimate\`.

Errors all look like this. Match on \`code\`, not \`message\`.

\`\`\`json
{ "error": { "code": "invalid_request", "message": "country must be a two letter code such as US.", "param": "country" } }
\`\`\`

## What to know about the numbers

Approved hours come from Ships. Hours from shipping a project again don't always reach Ships, so a total may be low. Where a Stardance project's own page shows more approved time than Ships, \`hours\` counts it and \`ships_hours\` holds what Ships has. Data is read on a schedule, not live: see [\`/status\`](/api/v1/status).

Only what Ships publishes about a person is here. No emails, Slack ids or transaction text, and no money next to a name.`,
  },
  servers: [{ url: "/api/v1" }],
  tags: [
    { name: "Ships" },
    { name: "Projects" },
    { name: "Programs" },
    { name: "People" },
    { name: "Countries" },
    { name: "Stats" },
    { name: "Money and events" },
    { name: "About the data" },
  ],
  paths: {
    "/ships": get(
      "Ships",
      "List ships",
      "One record for each approval. `totals` counts everything that matches, not only this page.",
      [...shipFilters, shipSort, ...paging(1000)],
      pageOf("Ship", { totals: obj({ ships: int, hours: num }) }),
    ),
    "/ships.csv": get("Ships", "Download ships as CSV", "Everything that matches, in one file.", [...shipFilters, shipSort], file("text/csv")),
    "/ships.ndjson": get("Ships", "Download ships as NDJSON", "Everything that matches, one ship per line.", [...shipFilters, shipSort], file("application/x-ndjson")),
    "/ships/{id}": get("Ships", "One ship", "The ids are Ships' own.", [inPath("id", "Ship id.", "")], answer(ref("Ship"))),
    "/projects": get(
      "Projects",
      "List projects with their total hours",
      "Ships of one project in one program added together. With date filters, only the approvals in that time are counted.",
      [...shipFilters, query("sort", "Order of the projects.", pick("hours", "approvals", "newest", "stars")), ...paging(1000)],
      pageOf("Project", { totals: obj({ projects: int, hours: num }) }),
    ),
    "/projects/lookup": {
      get: {
        tags: ["Projects"],
        summary: "Look up repositories",
        description: "Has this repository shipped, where and for how many hours? Repeat `code_url` for more than one.",
        parameters: [
          {
            name: "code_url",
            in: "query",
            required: true,
            description: "A link to the code.",
            schema: list(str),
            style: "form",
            explode: true,
            example: ["https://github.com/jeremy341/poorup"],
          },
        ],
        responses: answer(list(ref("Lookup"))),
      },
      post: {
        tags: ["Projects"],
        summary: "Look up many repositories",
        description: "The same, for up to 2,000 links. Send JSON.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: obj({ code_urls: { ...list(str), maxItems: 2000 } }),
              example: { code_urls: ["https://github.com/hackclub/ships", "github.com/jeremy341/poorup"] },
            },
          },
        },
        responses: answer(list(ref("Lookup"))),
      },
    },
    "/programs": get(
      "Programs",
      "List programs",
      "Every program we know, with or without a start date, with its totals and money.",
      [
        query("q", "Words in the name."),
        query("active_since", "Only programs that approved a ship on or after this day.", day),
        query("has_ships", "Only programs with, or without, ships.", pick("true", "false")),
        query("sort", "Order of the programs.", pick("name", "ships", "hours", "newest")),
      ],
      answer(list(ref("Program")), { totals: obj({ programs: int }) }),
    ),
    "/programs/{slug}": get("Programs", "One program", "Totals, money, hours per ship and code hosts.", [slug], answer(ref("Program"))),
    "/programs/{slug}/activity": get("Programs", "A program over time", "Ships and hours per month, countries, and money in and out. Countries with under 5 ships are one row, `ZZ`.", [slug], answer(any)),
    "/programs/{slug}/money": get("Programs", "A program's money", "Its HCB organization by month, by kind, transfers to and from other programs, fines, and its balance on each day it was read.", [slug], answer(any)),
    "/programs/{slug}/flow": get("Programs", "Where its shippers came from and went", "Programs that share the most shippers, and the steps before and after.", [slug], answer(any)),
    "/compare": get("Programs", "Compare programs", "Summaries and ships per month, side by side.", [{ ...query("programs", "2 to 6 programs, separated by commas.", str, "fallout,macondo"), required: true }], answer(list(ref("Program")))),
    "/people": get(
      "People",
      "Ranked people",
      "The people board. Ranks are within the program and country you pick; a search does not change them. A list with under 5 people is empty.",
      [program, country, query("q", "A name or GitHub name."), query("sort", "What to rank by.", pick("hours", "ships", "programs", "stars")), ...paging(100)],
      pageOf("Ranked", { totals: obj({ ranked: int, matching: int }) }),
    ),
    "/people/{slug}": get("People", "One person", "Totals, ranks, programs, months and projects with their approval history.", [inPath("slug", "Their GitHub name, lower case.", "jeremy341")], answer(any)),
    "/leaders": get("People", "Who leads", "The person with the most approved hours in each program or country.", [query("by", "One row per program or per country.", pick("program", "country"))], answer(list(any))),
    "/countries": get("Countries", "List countries", "Ships, hours, shippers and programs for each country.", [], answer(list(any))),
    "/countries/{code}": get("Countries", "One country", "Its programs, how people move between them and what they build. Counts under 5 people are left out.", [inPath("code", "Two letter country code.", "IN")], answer(any)),
    "/stats": get("Stats", "Totals", "Ships, hours, shippers, programs, countries and the budget estimate.", [], answer(any)),
    "/stats/timeseries": get(
      "Stats",
      "Ships over time",
      "Approved ships and hours per day, week, month, quarter or year. Periods with none are left out.",
      [query("interval", "Size of each period.", pick("day", "week", "month", "quarter", "year")), program, ...dates],
      answer(list(obj({ period: day, ships: int, hours: num }))),
    ),
    "/flows": get("Stats", "Biggest moves between programs", "Where shippers went after their first program.", [query("limit", "How many, up to 200.", int)], answer(list(obj({ from: str, to: str, shippers: int })))),
    "/transactions": get(
      "Money and events",
      "HCB ledger lines",
      "Lines of organizations matched to a program. Amounts, dates and kinds only, without their text.",
      [program, query("direction", "Money in or out.", pick("in", "out")), query("type", "HCB's kind of line. `card_grant_return` is Moneta's name for grant money coming back."), ...dates, ...paging(1000)],
      pageOf("Transaction", { totals: obj({ transactions: int }) }),
    ),
    "/fines": get("Money and events", "Fines", "Fines charged and returned. A negative amount is a return.", [program], answer(list(any))),
    "/events": get("Money and events", "Events", "Hack Club events, newest first.", [program], answer(list(any))),
    "/status": get("About the data", "When each source was read", "Check this before you trust a number.", [], answer(list(any))),
    "/openapi.json": get("About the data", "This description", "OpenAPI 3.1.", [], file("application/json")),
  },
  components: {
    schemas: {
      Pagination: obj({ page: int, limit: int, pages: int, next_page: maybe(int) }),
      ProgramRef: obj({ slug: str, name: str, ships_id: maybe(str) }),
      PersonRef: { ...obj({ slug: str, github_username: str, display_name: maybe(str), url: str }), type: ["object", "null"] },
      Ship: obj({
        id: str,
        name: str,
        program: ref("ProgramRef"),
        person: ref("PersonRef"),
        hours: num,
        ships_hours: maybe(num),
        approved_at: maybe(day),
        github_stars: int,
        country: maybe(str),
        code_url: maybe(str),
        demo_url: maybe(str),
      }),
      Project: obj({
        name: str,
        part: maybe(str),
        repo: maybe(str),
        program: ref("ProgramRef"),
        person: ref("PersonRef"),
        hours: num,
        approvals: int,
        first_approved: maybe(day),
        last_approved: maybe(day),
        github_stars: int,
        code_url: maybe(str),
        demo_url: maybe(str),
        history: list(obj({ ship_id: str, approved_at: maybe(day), hours: num, total: num })),
      }),
      Lookup: obj({ code_url: str, repo: maybe(str), found: { type: "boolean" }, hours: num, programs: list(str), projects: list(ref("Project")) }),
      Money: { ...obj({ cents: int, currency: str, label: pick("actual", "published", "estimate"), source: str }), type: ["object", "null"] },
      Program: obj({
        slug: str,
        name: str,
        ships_id: maybe(str),
        status: maybe(str),
        description: maybe(str),
        website: maybe(str),
        slack_channel: maybe(str),
        opens: maybe(day),
        deadline: maybe(day),
        ends_at: maybe(day),
        first_approved: maybe(day),
        last_approved: maybe(day),
        ships: maybe(int),
        hours: maybe(num),
        shippers: maybe(int),
        countries: maybe(int),
        github_stars: maybe(int),
        money: obj({ budget: ref("Money"), spent: ref("Money"), raised: ref("Money"), balance: ref("Money"), fines: ref("Money") }),
      }),
      Ranked: obj({
        rank: int,
        slug: str,
        github_username: str,
        display_name: maybe(str),
        hours: num,
        ships: int,
        programs: int,
        github_stars: int,
        country: maybe(str),
        last_approved: maybe(day),
      }),
      Transaction: obj({ id: str, date: day, type: str, amount_cents: int, label: str, program: str }),
    },
  },
};
