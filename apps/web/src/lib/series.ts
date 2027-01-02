// Shapes query rows into the series the charts take.
import { monthRange } from "./dates";
import { REGIONS, regionOf } from "./geo";

interface MonthRow {
  month: string;
  country: string;
  ships: number;
  hours: number;
}

/** One series per region, over every month, in the fixed region order. */
export function byRegion(rows: MonthRow[], measure: "ships" | "hours" = "ships") {
  const months = monthRange(rows.map((r) => r.month));
  const at = new Map(months.map((m, i) => [m, i]));
  const values = new Map<string, number[]>(REGIONS.map((r) => [r.name, months.map(() => 0)]));
  for (const row of rows) values.get(regionOf(row.country))![at.get(row.month)!]! += row[measure];
  return {
    months,
    series: REGIONS.map((r) => ({ name: r.name, color: r.color, values: values.get(r.name)! })).filter((s) => s.values.some(Boolean)),
  };
}

/** Rows of a country by month heatmap: the biggest countries, over the given months. */
export function countryGrid(rows: MonthRow[], months: string[], limit: number) {
  const byCountry = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (row.country === "??") continue;
    const mine = byCountry.get(row.country) ?? byCountry.set(row.country, new Map()).get(row.country)!;
    mine.set(row.month, (mine.get(row.month) ?? 0) + row.ships);
  }
  return [...byCountry]
    .map(([code, mine]) => ({ code, total: [...mine.values()].reduce((a, b) => a + b, 0), values: months.map((m) => mine.get(m) ?? 0) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

/** Puts rows with a month on a fixed list of months. Missing months are zero. */
export function onMonths<T extends { month: string }>(months: string[], rows: T[], value: (row: T) => number) {
  const found = new Map(rows.map((row) => [row.month, value(row)]));
  return months.map((m) => found.get(m) ?? 0);
}
