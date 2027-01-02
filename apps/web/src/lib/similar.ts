// Which programs look alike: what was built, where its shippers are and how big the projects are.

export interface Profile {
  id: number;
  /** Named counts: ships by topic, by country and by project size. */
  features: Record<string, number>[];
}

/** Programs with fewer ships than this have no shape worth comparing. */
export const SIMILAR_MIN_SHIPS = 20;

const shares = (counts: Record<string, number>) => {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return new Map(Object.entries(counts).map(([key, n]) => [key, total ? n / total : 0]));
};

/**
 * How alike two programs are, from -1 to 1. Each feature is compared as its difference from the
 * average program, so that what nearly every program has (games, websites, the biggest countries)
 * does not make them all look the same.
 */
export function similarPrograms(profiles: Profile[], id: number, limit = 5) {
  const count = profiles[0]?.features.length ?? 0;
  const spread = profiles.map((p) => ({ id: p.id, features: p.features.map(shares) }));
  const means = Array.from({ length: count }, (_, i) => {
    const mean = new Map<string, number>();
    for (const p of spread) for (const [key, share] of p.features[i]!) mean.set(key, (mean.get(key) ?? 0) + share / spread.length);
    return mean;
  });
  const centred = spread.map((p) => ({
    id: p.id,
    features: p.features.map((f, i) => [...means[i]!].map(([key, mean]) => (f.get(key) ?? 0) - mean)),
  }));
  const me = centred.find((p) => p.id === id);
  if (!me) return [];
  const cosine = (a: number[], b: number[]) => {
    let dot = 0;
    let aa = 0;
    let bb = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i]! * b[i]!;
      aa += a[i]! ** 2;
      bb += b[i]! ** 2;
    }
    return aa && bb ? dot / Math.sqrt(aa * bb) : 0;
  };
  return centred
    .filter((p) => p.id !== id)
    .map((p) => ({ id: p.id, score: p.features.reduce((sum, f, i) => sum + cosine(f, me.features[i]!), 0) / count }))
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .slice(0, limit);
}

/** The share of a program's ships approved within 90 days of its first. Null while it is younger. */
export function firstNinetyDays(days: { date: string; ships: number }[], today: string) {
  if (!days.length) return null;
  const first = days.reduce((a, d) => (d.date < a ? d.date : a), days[0]!.date);
  const end = new Date(Date.parse(first) + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (today < end) return null;
  const total = days.reduce((n, d) => n + d.ships, 0);
  return total ? days.reduce((n, d) => n + (d.date < end ? d.ships : 0), 0) / total : null;
}
