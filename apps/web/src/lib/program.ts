// One program's figures, joined from Ships, the YSWS Catalog, Events and HCB.
import { countryMonths, finesList, monthlyMoney, programStatsRow, type ProgramRow, schema } from "@moneta/db";
import { monthRange } from "./dates";

export const ratio = (a: number | null, b: number | null) => (a === null || !b ? null : a / b);

export const add = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const cumulative = (values: number[]) => values.reduce<number[]>((acc, v) => [...acc, (acc.at(-1) ?? 0) + v], []);

/** Each value as a percentage of their total. */
export const shares = (values: number[]) => {
  const total = add(values);
  return values.map((v) => (total ? (v / total) * 100 : 0));
};

export const median = (values: number[]) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

/** Adds up named counts, such as the topics of several programs. */
export function merge(records: Record<string, number>[]) {
  const sum: Record<string, number> = {};
  for (const record of records) for (const [key, n] of Object.entries(record)) sum[key] = (sum[key] ?? 0) + n;
  return sum;
}

/** Named counts as bar rows, biggest first, with their share of `of`. */
export function bars(record: Record<string, number>, of = add(Object.values(record))) {
  return Object.entries(record)
    .sort((a, b) => b[1] - a[1])
    .map(([name, n]) => ({
      name,
      value: n,
      text: `${n.toLocaleString("en-US")} (${of ? Math.round((n / of) * 100) : 0}%)`,
    }));
}

/** Every month that has ships, money or fines for one program, with everything known about it. */
export async function programMonthly(program: ProgramRow) {
  const [cube, money, stats, fines] = await Promise.all([
    countryMonths(program.id),
    monthlyMoney(program.id),
    programStatsRow(program.id),
    finesList(program.id),
  ]);
  const detail = stats?.detail?.months ?? {};
  const fineMonth = (date: string) => `${date.slice(0, 7)}-01`;
  const months = monthRange([
    ...cube.map((r) => r.month),
    ...money.map((r) => r.month),
    ...fines.map((f) => fineMonth(f.date)),
  ]);

  const rows = months.map((month) => {
    const ships = cube.filter((r) => r.month === month);
    const ledger = money.find((r) => r.month === month);
    const d = detail[month];
    return {
      month,
      ships: add(ships.map((r) => r.ships)),
      hours: add(ships.map((r) => r.hours)),
      countries: ships.filter((r) => r.country !== "??").length,
      shippers: d?.shippers ?? 0,
      newToHackClub: d?.newToHackClub ?? 0,
      fromElsewhere: d?.fromElsewhere ?? 0,
      stars: d?.stars ?? 0,
      buckets: d?.buckets ?? schema.HOUR_BUCKETS.map(() => 0),
      moneyIn: ledger?.in ?? 0,
      moneyOut: ledger?.out ?? 0,
      fines: add(fines.filter((f) => fineMonth(f.date) === month).map((f) => f.amountCents)),
    };
  });

  return { months, rows, cube, detail: stats?.detail ?? null, stats, fines };
}
