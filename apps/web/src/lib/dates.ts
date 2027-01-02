/** A calendar date like 2026-03-02 as local midnight, so no time zone shifts the day. */
export function localDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

/** Short axis labels. Adds the year when the dates span more than one, so labels stay unique. */
export function dayLabels(isos: string[]) {
  const years = new Set(isos.map((iso) => iso.slice(0, 4))).size;
  const format = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    ...(years > 1 && { year: "2-digit" }),
  });
  return isos.map((iso) => format.format(localDate(iso)));
}
