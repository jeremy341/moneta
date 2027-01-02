// How programs did lately, for the home page and the performance page.
import { dailyByProgram, finesList, latestShipDate, moneyByDay, programRows } from "@moneta/db";
import { dollars, num } from "./format";

const DAY = 86_400_000;
export const WINDOWS = [
  ["7", "7 days"],
  ["30", "30 days"],
  ["90", "90 days"],
  ["365", "Year"],
] as const;

export interface RecentRow {
  slug: string;
  name: string;
  /** Approved ships in this window and in the one before it. */
  ships: number;
  before: number;
  hours: number;
  moneyIn: number;
  moneyOut: number;
  /** Approved ships per week, oldest first, over the last half year. */
  trend: number[];
}

export interface Highlight {
  title: string;
  /** Null when nothing qualifies. */
  program: { slug: string; name: string } | null;
  value: string;
  note: string;
  direction?: "up" | "down";
}

const WEEKS = 26;

/** "+34%", "×12" once a percentage stops meaning much, or "new" when there was nothing before. */
export function changeText(now: number, before: number) {
  if (!before) return now ? "new" : "0%";
  const pct = (now - before) / before;
  return pct >= 10 ? `×${Math.round(pct + 1).toLocaleString("en-US")}` : `${pct > 0 ? "+" : ""}${Math.round(pct * 100)}%`;
}

/** Every program that did something in the last `days` days or the `days` before, and what stands out. */
export async function recent(days: number) {
  const anchor = (await latestShipDate()) ?? new Date().toISOString().slice(0, 10);
  const end = Date.parse(anchor);
  const since = new Date(end - Math.max(days * 2, WEEKS * 7) * DAY).toISOString().slice(0, 10);
  // Money dated after the latest approval counts as the latest day.
  const back = (date: string) => Math.max(0, Math.round((end - Date.parse(date)) / DAY));

  const [list, shipped, moved, fined] = await Promise.all([programRows(), dailyByProgram(since), moneyByDay(since), finesList()]);

  const byId = new Map<number, RecentRow>(
    list.map((p) => [
      p.id,
      { slug: p.slug, name: p.name, ships: 0, before: 0, hours: 0, moneyIn: 0, moneyOut: 0, trend: new Array<number>(WEEKS).fill(0) },
    ]),
  );
  for (const r of shipped) {
    const row = byId.get(r.programId)!;
    const ago = back(r.date);
    if (ago < days) (row.ships += r.ships), (row.hours += r.hours);
    else if (ago < days * 2) row.before += r.ships;
    const week = Math.floor(ago / 7);
    if (week < WEEKS) row.trend[WEEKS - 1 - week]! += r.ships;
  }
  for (const r of moved) {
    const row = r.programId === null ? undefined : byId.get(r.programId);
    if (row && back(r.date) < days) (row.moneyIn += r.in), (row.moneyOut += r.out);
  }

  const rows = [...byId.values()].filter((r) => r.ships || r.before || r.moneyIn || r.moneyOut);

  const best = (score: (r: RecentRow) => number) =>
    rows.reduce<RecentRow | null>((top, r) => (score(r) > (top ? score(top) : 0) ? r : top), null);
  const most = best((r) => r.ships);
  const rose = best((r) => r.ships - r.before);
  const fell = best((r) => r.before - r.ships);
  const raised = best((r) => r.moneyIn);
  const spent = best((r) => r.moneyOut);
  const fine = fined.filter((f) => f.slug && f.amountCents > 0 && back(f.date) < days).sort((a, b) => b.amountCents - a.amountCents)[0];
  const fresh = list
    .filter((p) => p.firstApproved && back(p.firstApproved) < days)
    .sort((a, b) => b.firstApproved!.localeCompare(a.firstApproved!));
  const all = rows.reduce((sum, r) => ({ now: sum.now + r.ships, before: sum.before + r.before }), { now: 0, before: 0 });

  const highlights: Highlight[] = [
    {
      title: "All programs",
      program: null,
      value: `${num(all.now)} ships`,
      note: `${changeText(all.now, all.before)} on the time before`,
    },
    {
      title: "Most shipped",
      program: most,
      value: most ? `${num(most.ships)} ships` : "-",
      note: most ? `${changeText(most.ships, most.before)} on the time before` : "No ships",
    },
    {
      title: "Biggest rise",
      program: rose,
      value: rose ? `▲ ${num(rose.ships - rose.before)} ships` : "-",
      note: rose ? `${num(rose.before)} to ${num(rose.ships)}` : "Nothing rose",
      direction: "up",
    },
    {
      title: "Biggest fall",
      program: fell,
      value: fell ? `▼ ${num(fell.before - fell.ships)} ships` : "-",
      note: fell ? `${num(fell.before)} to ${num(fell.ships)}` : "Nothing fell",
      direction: "down",
    },
    {
      title: "Most money in",
      program: raised,
      value: raised ? dollars(raised.moneyIn) : "-",
      note: raised ? "Received by its HCB organization" : "No HCB money",
    },
    {
      title: "Most money out",
      program: spent,
      value: spent ? dollars(spent.moneyOut) : "-",
      note: spent ? "Left its HCB organization" : "No HCB money",
    },
    {
      title: "Biggest fine",
      program: fine ? { slug: fine.slug!, name: fine.program! } : null,
      value: fine ? dollars(fine.amountCents) : "-",
      note: fine ? `Charged ${fine.date}` : "No fines",
    },
    {
      title: "Newest program",
      program: fresh[0] ?? null,
      value: `${num(fresh.length)} started`,
      note: fresh[0] ? `First approval ${fresh[0].firstApproved}` : "No new programs",
    },
  ];

  return { anchor, rows, highlights };
}
