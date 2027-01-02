// Figures that only exist when sources are put together.
import { outLines, dailyHours } from "@moneta/db";
import { localDate } from "./dates";

const DAY = 86_400_000;

/** The date by which half of the total had happened. */
function halfway(rows: { date: string; weight: number }[]) {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
  const half = sorted.reduce((n, r) => n + r.weight, 0) / 2;
  let sum = 0;
  for (const row of sorted) if ((sum += row.weight) >= half) return localDate(row.date).getTime();
  return null;
}

/** Programs smaller than this give a lag that is mostly noise. */
export const LAG_MIN_HOURS = 200;
export const LAG_MIN_CENTS = 100_000;

/**
 * Days between half of a program's hours being approved (Ships) and half of its money having
 * left its organization (HCB). Negative means the money went out before most of the work was
 * approved. Not a payment time: money out covers more than paying for those hours.
 */
export async function payoutLags(programId?: number) {
  const [work, money] = await Promise.all([dailyHours(programId), outLines(programId)]);
  const group = <T,>(rows: T[], key: (row: T) => number) => {
    const map = new Map<number, T[]>();
    for (const row of rows) (map.get(key(row)) ?? map.set(key(row), []).get(key(row))!).push(row);
    return map;
  };
  const hoursBy = group(work, (r) => r.programId);
  const moneyBy = group(money, (r) => r.programId!);

  const lags = new Map<number, number>();
  for (const [id, lines] of moneyBy) {
    const hours = hoursBy.get(id) ?? [];
    if (hours.reduce((n, r) => n + r.hours, 0) < LAG_MIN_HOURS) continue;
    if (lines.reduce((n, r) => n - r.amountCents, 0) < LAG_MIN_CENTS) continue;
    const worked = halfway(hours.map((r) => ({ date: r.date, weight: r.hours })));
    const paid = halfway(lines.map((r) => ({ date: r.date, weight: -r.amountCents })));
    if (worked !== null && paid !== null) lags.set(id, Math.round((paid - worked) / DAY));
  }
  return lags;
}

export const lagText = (days: number) =>
  days === 0 ? "same day" : `${Math.abs(days)} days ${days > 0 ? "after" : "before"}`;
