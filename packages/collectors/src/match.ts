// Which HCB organization is a program's. Only a name that says so counts.
import { normalise } from "./util.ts";

/** "YSWS - Boba Drops" or "ysws-boba-drops" becomes "bobadrops". */
const bare = (text: string) => normalise(text.replace(/ysws/gi, " "));

/** A program's org is the one named "YSWS - <program>". Failing that, an HQ org with exactly its name. */
export function matchOrgs<O extends { name: string; slug: string; category: string | null }>(
  orgs: O[],
  programs: { id: number; slug: string; name: string }[],
) {
  const byName = new Map<string, number>();
  for (const p of programs) {
    byName.set(normalise(p.slug), p.id);
    byName.set(normalise(p.name), p.id);
  }

  const matches = new Map<number, O>();
  for (const org of orgs) {
    if (!/ysws/i.test(`${org.name} ${org.slug}`)) continue;
    const id = byName.get(bare(org.name)) ?? byName.get(bare(org.slug));
    if (id !== undefined && !matches.has(id)) matches.set(id, org);
  }
  for (const org of orgs) {
    if (org.category !== "hack_club_hq") continue;
    const id = byName.get(normalise(org.name));
    if (id !== undefined && !matches.has(id)) matches.set(id, org);
  }
  return matches;
}
