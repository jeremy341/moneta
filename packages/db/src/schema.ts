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
  // Made-up rows used to try the app. The site marks them clearly.
  sample: boolean("sample").notNull().default(false),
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
  sourceId: sourceId(),
});

export const rawResponses = pgTable("raw_responses", {
  id: serial("id").primaryKey(),
  source: text("source").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  body: jsonb("body").notNull(),
});
