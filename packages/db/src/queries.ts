// The one query layer shared by the website, the API and later the MCP server.
import { and, asc, desc, eq, lt, sql } from "drizzle-orm";
import { db } from "./client.ts";
import { budgetCents, payoutCents, type MoneyValue } from "./money.ts";
import { activityDaily, programs, rates, sources, transactions } from "./schema.ts";

export function listPrograms() {
  return db()
    .select({
      slug: programs.slug,
      name: programs.name,
      status: programs.status,
      category: programs.category,
      sample: programs.sample,
      ships: sql<number | null>`sum(${activityDaily.ships})`.mapWith(Number),
      hours: sql<number | null>`sum(${activityDaily.hours})`.mapWith(Number),
    })
    .from(programs)
    .leftJoin(activityDaily, eq(activityDaily.programId, programs.id))
    .groupBy(programs.id)
    .orderBy(asc(programs.name));
}

export async function getProgram(slug: string) {
  const [program] = await db().select().from(programs).where(eq(programs.slug, slug));
  if (!program) return null;

  const [activity] = await db()
    .select({
      days: sql<number>`count(*)`.mapWith(Number),
      ships: sql<number>`coalesce(sum(${activityDaily.ships}), 0)`.mapWith(Number),
      hours: sql<number>`coalesce(sum(${activityDaily.hours}), 0)`.mapWith(Number),
      asOf: sql<string | null>`max(${activityDaily.date})`,
    })
    .from(activityDaily)
    .where(eq(activityDaily.programId, program.id));

  // Latest known rate. Later: apply the rate that was valid when the hours were approved.
  const [rate] = await db()
    .select({
      centsPerHour: rates.centsPerHour,
      validFrom: rates.validFrom,
      url: sources.url,
    })
    .from(rates)
    .innerJoin(sources, eq(sources.id, rates.sourceId))
    .where(and(eq(rates.programId, program.id), eq(rates.kind, "base")))
    .orderBy(desc(rates.validFrom))
    .limit(1);

  const [spend] = await db()
    .select({
      cents: sql<number | null>`-sum(${transactions.amountCents})`,
      asOf: sql<string | null>`max(${transactions.date})`,
    })
    .from(transactions)
    .where(and(eq(transactions.programId, program.id), lt(transactions.amountCents, 0)));

  // A value stays null when its inputs are missing. Nothing is filled in.
  const hours = activity && activity.days > 0 ? activity.hours : null;
  const from = (name: string) => (program.sample ? "sample data" : name);

  const budget: MoneyValue | null =
    hours === null
      ? null
      : { cents: budgetCents(hours), label: "estimate", asOf: activity!.asOf, source: from("Ships hours × $8.50") };

  const payout: MoneyValue | null =
    hours === null || !rate
      ? null
      : {
          cents: payoutCents(hours, rate.centsPerHour),
          label: "estimate",
          asOf: activity!.asOf,
          source: from("Ships hours × advertised rate"),
        };

  const remainder: MoneyValue | null =
    budget && payout
      ? { cents: budget.cents - payout.cents, label: "estimate", asOf: budget.asOf, source: from("budget − payout") }
      : null;

  const advertisedRate: MoneyValue | null = rate
    ? { cents: rate.centsPerHour, label: "published", asOf: rate.validFrom, source: from(rate.url) }
    : null;

  const actualSpend: MoneyValue | null =
    spend?.cents == null
      ? null
      : { cents: Number(spend.cents), label: "actual", asOf: spend.asOf, source: from("HCB") };

  return {
    ...program,
    activity: { ships: hours === null ? null : activity!.ships, hours },
    money: { budget, payout, remainder, advertisedRate, actualSpend },
  };
}
