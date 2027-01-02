// Public read-only API. Reads only from our database, never from outside services.
import { serve } from "@hono/node-server";
import {
  countryMonths,
  countryRows,
  getProgram,
  listPrograms,
  monthlyMoney,
  programCountryRows,
  programRows,
  totals,
} from "@moneta/db";
import { Hono } from "hono";

const app = new Hono();

app.get("/health", (c) => c.json({ ok: true }));

app.get("/programs", async (c) => c.json({ programs: await listPrograms() }));

app.get("/programs/:slug", async (c) => {
  const program = await getProgram(c.req.param("slug"));
  return program ? c.json(program) : c.json({ error: "not found" }, 404);
});

app.get("/programs/:slug/activity", async (c) => {
  const program = (await programRows()).find((p) => p.slug === c.req.param("slug"));
  if (!program) return c.json({ error: "not found" }, 404);
  const [months, countries, money] = await Promise.all([
    countryMonths(program.id),
    programCountryRows(program.id),
    monthlyMoney(program.id),
  ]);
  // Months are added up over countries, so small countries cannot be singled out here.
  const ships = new Map<string, { ships: number; hours: number }>();
  for (const row of months) {
    const month = ships.get(row.month) ?? ships.set(row.month, { ships: 0, hours: 0 }).get(row.month)!;
    month.ships += row.ships;
    month.hours += row.hours;
  }
  return c.json({
    months: [...ships].map(([month, value]) => ({ month, ...value })),
    countries,
    money: money.map((m) => ({ month: m.month, inCents: m.in, outCents: m.out })),
  });
});

app.get("/countries", async (c) => c.json({ countries: await countryRows() }));

app.get("/stats", async (c) => c.json({ totals: await totals() }));

const port = Number(process.env.API_PORT ?? 3000);
serve({ fetch: app.fetch, port, hostname: process.env.API_HOST ?? "127.0.0.1" }, () => {
  console.log(`API on http://localhost:${port}`);
});
