// "Follow the money": where program money came from, which programs it reached and where it went.

export interface MoneyPart {
  /** The program's name. */
  program: string;
  side: "in" | "out";
  /** The source it came from, or what it went to. */
  name: string;
  cents: number;
}

const add = (map: Map<string, number>, key: string, n: number) => map.set(key, (map.get(key) ?? 0) + n);
const biggest = (map: Map<string, number>, limit: number) =>
  new Set([...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([name]) => name));

/**
 * Nodes and links for a three-step flow. Only the biggest of each step are named, the rest are
 * added together. What came into a program and did not go out again is "Still in HCB".
 */
export function followTheMoney(parts: MoneyPart[], limits = { sources: 8, programs: 10, spending: 8 }) {
  const sources = new Map<string, number>();
  const programs = new Map<string, number>();
  const spending = new Map<string, number>();
  for (const p of parts) {
    if (p.cents <= 0) continue;
    if (p.side === "in") {
      add(sources, p.name, p.cents);
      add(programs, p.program, p.cents);
    } else add(spending, p.name, p.cents);
  }
  const topSources = biggest(sources, limits.sources);
  const topPrograms = biggest(programs, limits.programs);
  const topSpending = biggest(spending, limits.spending);
  // A kind of line can be money in and money out, such as bank transactions. A flow chart cannot
  // loop back on itself, so the spending end then gets its own name.
  const spent = (name: string) => (topSources.has(name) || topPrograms.has(name) ? `${name} (out)` : name);

  const links = new Map<string, number>();
  const balance = new Map<string, number>();
  for (const p of parts) {
    if (p.cents <= 0) continue;
    const program = topPrograms.has(p.program) ? p.program : "Other programs";
    if (p.side === "in") {
      add(links, JSON.stringify([topSources.has(p.name) ? p.name : "Other sources", program]), p.cents);
      add(balance, program, p.cents);
    } else {
      add(links, JSON.stringify([program, topSpending.has(p.name) ? spent(p.name) : "Other spending"]), p.cents);
      add(balance, program, -p.cents);
    }
  }
  for (const [program, left] of balance) if (left > 0) add(links, JSON.stringify([program, "Still in HCB"]), left);

  const found = [...links].map(([key, cents]) => {
    const [source, target] = JSON.parse(key) as [string, string];
    return { source, target, value: cents / 100 };
  });
  const nodes = [...new Set(found.flatMap((l) => [l.source, l.target]))].map((name) => ({ name }));
  return { nodes, links: found };
}
