import { formatCents } from "@moneta/db";

export const dash = "—";

export const num = (n: number | null) => (n === null ? dash : n.toLocaleString("en-US"));

export const money = (cents: number | null) => (cents === null ? dash : formatCents(cents));


/** Adds values, ignoring missing ones. Null if all are missing. */
export const total = (values: (number | null)[]) => {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

const types: Record<string, string> = {
  hq_transfer: "HQ transfers",
  sponsor: "Sponsors",
  prize: "Prizes",
  shipping: "Shipping",
  event: "Events",
  fee: "Fees",
};

export const typeName = (type: string) => types[type] ?? type;

/** Nodes and links for the money flow chart. */
export function flow(rows: { type: string; in: number; out: number }[], middle: string) {
  const nodes = [{ name: middle }];
  const links: { source: string; target: string; value: number }[] = [];
  let balance = 0;
  for (const row of rows) {
    balance += row.in - row.out;
    if (row.in > 0) {
      nodes.push({ name: typeName(row.type) });
      links.push({ source: typeName(row.type), target: middle, value: row.in / 100 });
    }
    if (row.out > 0) {
      const name = typeName(row.type) + (row.in > 0 ? " (out)" : "");
      nodes.push({ name });
      links.push({ source: middle, target: name, value: row.out / 100 });
    }
  }
  if (balance > 0) {
    nodes.push({ name: "Not spent" });
    links.push({ source: middle, target: "Not spent", value: balance / 100 });
  }
  return { nodes, links };
}
