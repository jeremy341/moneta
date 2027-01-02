// Tables from `docs/Moneta technical spec.md` section 7. Money is always integer cents.
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const labelEnum = pgEnum("label", ["actual", "published", "estimate"]);

/** The longer text the YSWS Catalog has for some programs. */
export interface CatalogText {
  section: string;
  about: string | null;
  steps: string[];
  details: string[];
  requirements: string[];
  participants: number | null;
}

/** [program slug or country code, count]. Biggest first, and nothing under 5 people. */
export type Counted = [string, number][];

/** How a program's shippers moved between programs. */
export interface Movement {
  /** Shippers we can tell apart. */
  people: number;
  /** Of them, how many joined another program afterwards. Null when that is under 5. */
  movedOn: number | null;
  next: Counted;
  previous: Counted;
  /** Shippers by country. */
  countries: Counted;
  /** Shippers whose first ever program was this one, and how many of them joined another later. */
  starters: number | null;
  stayed: number | null;
  nextByCountry: Record<string, Counted>;
}

/** What shippers from one country do. Country is all Ships knows about where someone is. */
export interface CountryDetail {
  people: number;
  /** Shippers by how many programs they shipped to: 1, 2, 3, 4, 5 or more. */
  perShipper: number[];
  programs: Counted;
  /** The program they shipped to first. */
  starts: Counted;
  /** [from, to, shippers], one program and the next one. */
  moves: [string, string, number][];
  /** Ships by what was built. */
  topics: Record<string, number>;
  /** Shippers whose first ship was in that quarter, keyed like "2026 Q1". Under 5 is left out. */
  newByQuarter: Record<string, number>;
}

/** Counts about one program's projects and shippers. Never anything about one person. */
export interface ProgramDetail {
  /** Keyed by the first day of the month. */
  months: Record<
    string,
    { shippers: number; newToHackClub: number; fromElsewhere: number; buckets: number[]; stars: number }
  >;
  topics: Record<string, number>;
  demoHosts: Record<string, number>;
  /** Ships by GitHub stars: 0, 1, 2 to 4, 5 to 9, 10 to 49, 50 and up. */
  starBuckets: number[];
  /** Shippers by how many ships they made here: 1, 2, 3, 4, 5 or more. */
  shipsPerShipper: number[];
  /** Shippers here by how many programs they shipped to: 1, 2, 3, 4, 5 or more. */
  programsPerShipper: number[];
  movement?: Movement;
}

export interface OrgInfo {
  category: string | null;
  createdAt: string | null;
  feeBalanceCents: number | null;
  incomingCents: number | null;
  frozen: boolean;
  website: string | null;
  donationLink: string | null;
  /** When the ledger was last read, and how many of its lines were still pending then. */
  read?: { at: string; pending: number };
}

const programId = () => integer("program_id").references(() => programs.id, { onDelete: "cascade" });
const cents = (name: string) => bigint(name, { mode: "number" });

export const programs = pgTable("programs", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  status: text("status"),
  startsAt: date("starts_at"),
  endsAt: date("ends_at"),
  category: text("category"),
  tracker: text("tracker"),
  trackingSince: date("tracking_since"),
  teams: boolean("teams"),
  // From the Ships API and the YSWS Catalog. Null when a source does not have the program.
  shipsId: text("ships_id"),
  firstApproved: date("first_approved"),
  lastApproved: date("last_approved"),
  description: text("description"),
  website: text("website"),
  slackChannel: text("slack_channel"),
  slackUrl: text("slack_url"),
  opens: date("opens"),
  deadline: date("deadline"),
  catalog: jsonb("catalog").$type<CatalogText>(),
});

export const programAliases = pgTable(
  "program_aliases",
  {
    programId: programId().notNull(),
    source: text("source").notNull(),
    externalName: text("external_name").notNull(),
  },
  (t) => [primaryKey({ columns: [t.source, t.externalName] })],
);

export const activityDaily = pgTable(
  "activity_daily",
  {
    programId: programId().notNull(),
    date: date("date").notNull(),
    ships: integer("ships").notNull(),
    hours: numeric("hours", { precision: 12, scale: 2, mode: "number" }).notNull(),
    // Per day only. Adding days together would count the same shipper twice.
    shippers: integer("shippers").notNull(),
  },
  (t) => [primaryKey({ columns: [t.programId, t.date] })],
);

export const hcbOrgs = pgTable("hcb_orgs", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  balanceCents: cents("balance_cents"),
  // Total ever received, and the program we matched the org to by its name.
  raisedCents: cents("raised_cents"),
  programId: integer("program_id").references(() => programs.id, { onDelete: "cascade" }),
  info: jsonb("info").$type<OrgInfo>(),
});

export const transactions = pgTable(
  "transactions",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => hcbOrgs.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    amountCents: cents("amount_cents").notNull(),
    type: text("type").notNull(),
    // Null means unassigned.
    programId: integer("program_id").references(() => programs.id, { onDelete: "set null" }),
    matchMethod: text("match_method"),
    receipts: integer("receipts"),
    receiptMissing: boolean("receipt_missing"),
    /** HCB's id of the transfer this line is one side of. */
    transferId: text("transfer_id"),
  },
  (t) => [index("transactions_program_idx").on(t.programId), index("transactions_org_idx").on(t.orgId)],
);

export const sources = pgTable("sources", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  label: labelEnum("label").notNull(),
});

const sourceId = () =>
  integer("source_id")
    .notNull()
    .references(() => sources.id);

export const rates = pgTable("rates", {
  id: serial("id").primaryKey(),
  programId: programId().notNull(),
  centsPerHour: integer("cents_per_hour").notNull(),
  kind: text("kind").notNull().default("base"),
  validFrom: date("valid_from"),
  validTo: date("valid_to"),
  sourceId: sourceId(),
});

export const shopItems = pgTable("shop_items", {
  id: serial("id").primaryKey(),
  programId: programId().notNull(),
  name: text("name").notNull(),
  price: numeric("price", { precision: 12, scale: 2, mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  validFrom: date("valid_from"),
  sourceId: sourceId(),
});

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  programId: programId(),
  title: text("title").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  slug: text("slug"),
  video: text("video"),
  sourceId: sourceId(),
});

export const rawResponses = pgTable("raw_responses", {
  id: serial("id").primaryKey(),
  source: text("source").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  body: jsonb("body").notNull(),
});

// Totals from the Ships export. Shipper counts are worked out in memory and only the counts are
// stored. The people tables at the end are the exception: they name people the way Ships does.

/** Ships and hours per program, month and country. */
export const shipCube = pgTable(
  "ship_cube",
  {
    programId: programId().notNull(),
    month: date("month").notNull(),
    country: text("country").notNull(),
    ships: integer("ships").notNull(),
    hours: numeric("hours", { precision: 12, scale: 2, mode: "number" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.programId, t.month, t.country] }), index("ship_cube_country_idx").on(t.country)],
);

export const programCountries = pgTable(
  "program_countries",
  {
    programId: programId().notNull(),
    country: text("country").notNull(),
    ships: integer("ships").notNull(),
    hours: numeric("hours", { precision: 12, scale: 2, mode: "number" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.programId, t.country] })],
);

export const programStats = pgTable("program_stats", {
  programId: integer("program_id")
    .primaryKey()
    .references(() => programs.id, { onDelete: "cascade" }),
  /** As the Ships API counts them. */
  shippers: integer("shippers").notNull(),
  stars: integer("stars").notNull(),
  /** Ships per hours bucket, in the order of HOUR_BUCKETS. */
  hourBuckets: jsonb("hour_buckets").$type<number[]>().notNull(),
  codeHosts: jsonb("code_hosts").$type<Record<string, number>>().notNull(),
  detail: jsonb("detail").$type<ProgramDetail>(),
});

/** Money moved between a program's HCB organization and others, added up per month. */
export const orgTransfers = pgTable(
  "org_transfers",
  {
    programId: programId().notNull(),
    month: date("month").notNull(),
    direction: text("direction").$type<"in" | "out">().notNull(),
    /** The other side: a program, a shared Hack Club fund, or a catch-all. Never a person. */
    other: text("other").notNull(),
    otherProgramId: integer("other_program_id").references(() => programs.id, { onDelete: "set null" }),
    cents: cents("cents").notNull(),
    lines: integer("lines").notNull(),
  },
  (t) => [primaryKey({ columns: [t.programId, t.month, t.direction, t.other] })],
);

/**
 * Transfers into program organizations and the shared funds, as HCB lists them. A side is null when
 * HCB does not show it. Only ids, dates and amounts: never a memo or a name.
 */
export const hcbTransfers = pgTable(
  "hcb_transfers",
  {
    id: text("id").primaryKey(),
    fromOrg: text("from_org"),
    toOrg: text("to_org"),
    date: date("date").notNull(),
    cents: cents("cents").notNull(),
  },
  (t) => [index("hcb_transfers_to_idx").on(t.toOrg)],
);

/**
 * Each organization's balance on each day it was read. HCB only gives today's, so this history
 * starts with the first import and can't be rebuilt. Not tied to hcb_orgs, so it outlives a re-read.
 */
export const hcbBalances = pgTable(
  "hcb_balances",
  {
    orgId: text("org_id").notNull(),
    date: date("date").notNull(),
    balanceCents: cents("balance_cents").notNull(),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.date] })],
);

/** How many shippers two programs share. Small overlaps are not stored. */
export const programOverlap = pgTable(
  "program_overlap",
  {
    programId: programId().notNull(),
    otherId: integer("other_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    shared: integer("shared").notNull(),
  },
  (t) => [primaryKey({ columns: [t.programId, t.otherId] })],
);

export const countries = pgTable("countries", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  ships: integer("ships").notNull(),
  hours: numeric("hours", { precision: 12, scale: 2, mode: "number" }).notNull(),
  shippers: integer("shippers").notNull(),
  programs: integer("programs").notNull(),
  detail: jsonb("detail").$type<CountryDetail>(),
});

export const platformMonths = pgTable("platform_months", {
  month: date("month").primaryKey(),
  shippers: integer("shippers").notNull(),
  /** Shippers whose first approved ship was in this month. */
  firstTime: integer("first_time").notNull(),
});

export const fines = pgTable("fines", {
  id: text("id").primaryKey(),
  programId: programId(),
  date: date("date").notNull(),
  amountCents: cents("amount_cents").notNull(),
});

/** Site-wide values that cannot be added up from the tables, such as distinct shippers. */
export const meta = pgTable("meta", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Projects on a program's own site whose repository Ships lists under that program, with the time logged there. */
export const loggedProjects = pgTable(
  "logged_projects",
  {
    /** The program's id on Ships. */
    program: text("program").notNull(),
    projectId: integer("project_id").notNull(),
    repo: text("repo").notNull(),
    /** Null until read. */
    seconds: integer("seconds"),
    /** The part of `seconds` in ships the site has approved. Only Stardance shows this. */
    approvedSeconds: integer("approved_seconds"),
    /** Changes when the project does: a devlog count or a date, depending on the site. */
    marker: text("marker"),
    /** The marker `seconds` was read at. */
    readMarker: text("read_marker"),
  },
  (t) => [primaryKey({ columns: [t.program, t.projectId] }), index("logged_projects_repo_idx").on(t.program, t.repo)],
);

/** Upper bounds of the hours-per-ship buckets. The first bucket holds ships without hours. */
export const HOUR_BUCKETS = [
  { label: "none", max: 0 },
  { label: "under 2h", max: 2 },
  { label: "2 to 5h", max: 5 },
  { label: "5 to 10h", max: 10 },
  { label: "10 to 20h", max: 20 },
  { label: "20 to 40h", max: 40 },
  { label: "40h and up", max: Infinity },
];

/** Where shippers went after their first program. Small flows are not stored. */
export const programFlow = pgTable(
  "program_flow",
  {
    programId: programId().notNull(),
    nextId: integer("next_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    shippers: integer("shippers").notNull(),
  },
  (t) => [primaryKey({ columns: [t.programId, t.nextId] })],
);

/**
 * The short lists of people with the most approved hours: everywhere, in one program or from one
 * country. `slug` is the person's page.
 */
export const topShippers = pgTable(
  "top_shippers",
  {
    scope: text("scope").$type<"all" | "program" | "country">().notNull(),
    /** Program's Ships id or country code. Empty for all programs together. */
    key: text("key").notNull(),
    rank: integer("rank").notNull(),
    slug: text("slug").notNull(),
    handle: text("handle").notNull(),
    ships: integer("ships").notNull(),
    hours: numeric("hours", { precision: 12, scale: 2, mode: "number" }).notNull(),
    programs: integer("programs").notNull(),
  },
  (t) => [primaryKey({ columns: [t.scope, t.key, t.rank] })],
);

/**
 * One row per person with a GitHub name the program recorded. A person is their Slack account
 * when Ships has one, the way its /users pages work, and otherwise the recorded GitHub name.
 */
export const people = pgTable(
  "people",
  {
    /** The page address: the GitHub name, lower case. */
    slug: text("slug").primaryKey(),
    /** The GitHub name they are most often recorded under, as written. */
    handle: text("handle").notNull(),
    /** Their other recorded GitHub names. */
    otherHandles: jsonb("other_handles").$type<string[]>().notNull(),
    /** The name Ships shows for them, when one was given. */
    displayName: text("display_name"),
    ships: integer("ships").notNull(),
    hours: numeric("hours", { precision: 12, scale: 2, mode: "number" }).notNull(),
    programs: integer("programs").notNull(),
    stars: integer("stars").notNull(),
    /** The country they ship from most, as Ships records it. */
    country: text("country"),
    firstApproved: date("first_approved"),
    lastApproved: date("last_approved"),
  },
  (t) => [index("people_hours_idx").on(t.hours)],
);

/**
 * Every ship, as Ships lists it, without its description or anything about the author beyond the
 * link to a people page. Ships whose author has no recorded GitHub name have no person.
 */
export const ships = pgTable(
  "ships",
  {
    shipId: text("ship_id").primaryKey(),
    personSlug: text("person_slug").references(() => people.slug, { onDelete: "set null" }),
    programId: programId().notNull(),
    name: text("name").notNull(),
    demoUrl: text("demo_url"),
    codeUrl: text("code_url"),
    hours: numeric("hours", { precision: 12, scale: 2, mode: "number" }).notNull(),
    /** What Ships holds, where `hours` counts more from the program's own site. Null otherwise. */
    shipsHours: numeric("ships_hours", { precision: 12, scale: 2, mode: "number" }),
    approvedAt: date("approved_at"),
    stars: integer("stars").notNull(),
    country: text("country").notNull(),
    /** False when Ships guessed the GitHub name from the repository owner. */
    handleRecorded: boolean("handle_recorded").notNull(),
    /** What it is, guessed from its name and description. The description itself is not kept. */
    topics: jsonb("topics").$type<string[]>().notNull().default([]),
  },
  (t) => [
    index("ships_person_idx").on(t.personSlug),
    index("ships_program_idx").on(t.programId),
    index("ships_approved_idx").on(t.approvedAt),
    index("ships_hours_idx").on(t.hours),
  ],
);
