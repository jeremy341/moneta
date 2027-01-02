/** A calendar date like 2026-03-02 as local midnight, so no time zone shifts the day. */
export function localDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" });

/** "2026-03-01" as "Mar 2026". */
export const monthName = (iso: string) => monthFormat.format(localDate(iso));

/** Every quarter, like "2026 Q3", from the first one given to the last finished one. */
export function quarterRange(quarters: string[], now = new Date()) {
  if (quarters.length === 0) return [];
  const index = (q: string) => Number(q.slice(0, 4)) * 4 + Number(q.slice(-1)) - 1;
  const from = Math.min(...quarters.map(index));
  const to = now.getFullYear() * 4 + Math.floor(now.getMonth() / 3) - 1;
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => `${Math.floor((from + i) / 4)} Q${((from + i) % 4) + 1}`);
}

/** Every month from the first to the last one given, as YYYY-MM-01, so quiet months show as gaps. */
export function monthRange(months: string[]) {
  if (months.length === 0) return [];
  const sorted = [...months].sort();
  const end = sorted.at(-1)!;
  const range: string[] = [];
  let [year, month] = sorted[0]!.split("-").map(Number) as [number, number];
  for (;;) {
    const iso = `${year}-${String(month).padStart(2, "0")}-01`;
    range.push(iso);
    if (iso >= end) return range;
    if (++month > 12) (month = 1), (year += 1);
  }
}
