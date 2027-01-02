// Loads made-up programs so the dashboard has something to show. Safe to run again.
// It only removes rows it marked as sample.
import { eq, like } from "drizzle-orm";
import { closeDb, db } from "./client.ts";
import { activityDaily, events, hcbOrgs, programs, rates, shopItems, sources, transactions } from "./schema.ts";

const day = (start: string, week: number) =>
  new Date(Date.parse(`${start}T00:00:00Z`) + week * 7 * 86_400_000).toISOString().slice(0, 10);

interface Sample {
  slug: string;
  name: string;
  status: string;
  category: string;
  tracker: string;
  teams: boolean;
  start: string;
  ships: number[];
  hours: number[];
  /** [week, cents per hour] */
  rates: [number, number][];
  /** [week, type, cents]. Positive is money in. Leave empty for a program without a transparent org. */
  money: [number, string, number][];
  events: [number, string][];
  /** Price in hours of the sticker pack, soldering iron and dev board. */
  shop: [number, number, number];
}

const samples: Sample[] = [
  {
    slug: "example-program",
    name: "Example Program",
    status: "ended",
    category: "hardware",
    tracker: "Hackatime",
    teams: false,
    start: "2026-03-02",
    ships: [6, 11, 14, 12, 18, 22, 19, 16, 9, 7, 4, 2],
    hours: [40, 70, 95, 80, 130, 160, 140, 120, 70, 50, 30, 15],
    rates: [[0, 400], [4, 500]],
    money: [
      [0, "hq_transfer", 300_000], [1, "sponsor", 100_000], [4, "hq_transfer", 380_000], [6, "sponsor", 70_000],
      [2, "prize", -60_000], [4, "prize", -110_000], [6, "prize", -140_000], [8, "prize", -130_000], [11, "prize", -80_000],
      [5, "shipping", -50_000], [9, "shipping", -140_000], [3, "event", -60_000], [10, "fee", -20_000],
    ],
    events: [[0, "Program opened"], [4, "Rate raised"], [8, "Ended early"]],
    shop: [2, 8, 20],
  },
  {
    slug: "sample-bravo",
    name: "Sample Bravo",
    status: "ended",
    category: "web",
    tracker: "Hackatime",
    teams: true,
    start: "2026-05-04",
    ships: [9, 15, 21, 25, 30, 27, 24, 31, 20, 12],
    hours: [55, 90, 130, 170, 200, 185, 160, 210, 120, 80],
    rates: [[0, 600]],
    money: [
      [0, "hq_transfer", 900_000], [5, "hq_transfer", 450_000], [2, "sponsor", 120_000],
      [3, "prize", -260_000], [5, "prize", -330_000], [7, "prize", -420_000], [9, "prize", -240_000],
      [6, "shipping", -90_000], [8, "event", -40_000], [9, "fee", -30_000],
    ],
    events: [[0, "Program opened"], [5, "Workshop"]],
    shop: [3, 7, 18],
  },
  {
    slug: "sample-charlie",
    name: "Sample Charlie",
    status: "live",
    category: "games",
    tracker: "Lapse",
    teams: false,
    start: "2026-09-07",
    ships: [3, 5, 9, 14, 13, 17, 21, 24],
    hours: [20, 35, 60, 95, 90, 120, 150, 180],
    rates: [[0, 350], [5, 450]],
    money: [
      [0, "hq_transfer", 400_000], [6, "hq_transfer", 200_000],
      [3, "prize", -90_000], [5, "prize", -120_000], [7, "prize", -140_000], [6, "shipping", -35_000],
    ],
    events: [[0, "Program opened"], [5, "Rate raised"]],
    shop: [1, 9, 24],
  },
  {
    slug: "sample-delta",
    name: "Sample Delta",
    status: "live",
    category: "ai",
    tracker: "Hackatime",
    teams: true,
    start: "2026-10-05",
    ships: [2, 6, 8, 11, 16, 15],
    hours: [15, 45, 55, 80, 125, 110],
    rates: [[0, 500]],
    money: [],
    events: [[0, "Program opened"]],
    shop: [2, 10, 16],
  },
];

await db().transaction(async (tx) => {
  await tx.delete(hcbOrgs).where(like(hcbOrgs.id, "org_sample%"));
  await tx.delete(programs).where(eq(programs.sample, true));
  await tx.delete(sources).where(like(sources.url, "sample:%"));

  const [source] = await tx
    .insert(sources)
    .values({ url: "sample:data", label: "published" })
    .returning({ id: sources.id });
  const sourceId = source!.id;

  for (const s of samples) {
    const [program] = await tx
      .insert(programs)
      .values({
        slug: s.slug,
        name: s.name,
        status: s.status,
        category: s.category,
        tracker: s.tracker,
        teams: s.teams,
        startsAt: s.start,
        endsAt: s.status === "ended" ? day(s.start, s.ships.length - 1) : null,
        trackingSince: s.start,
        sample: true,
      })
      .returning({ id: programs.id });
    const programId = program!.id;

    await tx.insert(activityDaily).values(
      s.ships.map((ships, i) => ({
        programId,
        date: day(s.start, i),
        ships,
        hours: s.hours[i]!,
        shippers: Math.max(1, Math.round(ships * 0.8)),
      })),
    );
    await tx.insert(rates).values(
      s.rates.map(([week, centsPerHour]) => ({ programId, centsPerHour, validFrom: day(s.start, week), sourceId })),
    );
    await tx.insert(shopItems).values(
      ["Sample sticker pack", "Sample soldering iron", "Sample dev board"].map((name, i) => ({
        programId,
        name,
        price: s.shop[i]!,
        currency: "hours",
        sourceId,
      })),
    );
    await tx.insert(events).values(
      s.events.map(([week, title]) => ({
        programId,
        title,
        startsAt: new Date(`${day(s.start, week)}T00:00:00Z`),
        sourceId,
      })),
    );

    if (s.money.length === 0) continue;
    const orgId = `org_sample_${s.slug}`;
    await tx.insert(hcbOrgs).values({ id: orgId, slug: `${s.slug}-org`, name: `${s.name} (sample)` });
    await tx.insert(transactions).values(
      s.money.map(([week, type, amountCents], i) => ({
        id: `txn_sample_${s.slug}_${i + 1}`,
        orgId,
        date: day(s.start, week),
        amountCents,
        type,
        programId,
        matchMethod: "sample",
      })),
    );
  }
});

console.log(`Seeded ${samples.length} sample programs.`);
await closeDb();
