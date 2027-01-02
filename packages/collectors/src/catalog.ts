// YSWS Catalog: what a program is, where it lives and when it runs.
import { db, schema } from "@moneta/db";
import { eq } from "drizzle-orm";
import { parse } from "yaml";
import { request } from "./http.ts";
import { normalise, saveMeta, slugify } from "./util.ts";

const URL_YML = "https://raw.githubusercontent.com/hackclub/YSWS-Catalog/main/data.yml";

interface Entry {
  name?: string;
  description?: string;
  website?: string;
  slack?: string;
  slackChannel?: string;
  status?: string;
  opens?: unknown;
  deadline?: unknown;
  ended?: unknown;
  detailedDescription?: string;
  steps?: unknown;
  details?: unknown;
  requirements?: unknown;
  participants?: unknown;
}

const day = (value: unknown) => {
  if (value === undefined || value === null) return null;
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null;
};

/** Some descriptions carry HTML line breaks. */
const plain = (value?: string) => value?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() ?? null;

const list = (value: unknown) => (Array.isArray(value) ? value.map((item) => plain(String(item))!).filter(Boolean) : []);

const link = (value?: string) => (value && /^https?:\/\//.test(value) ? value : null);

/** "https://out-to-c.hackclub.com/" also identifies the program "out-to-c". */
const subdomain = (website?: string) => website?.match(/^https?:\/\/(?:www\.)?([a-z0-9-]+)\.hackclub\.com/i)?.[1];

export async function importCatalog() {
  const doc = parse(await request(URL_YML, 500, (r) => r.text())) as Record<string, Entry[] | null>;
  // Drafts are programs that are not announced yet, so they are left out.
  const entries = ["limitedTime", "indefinite", "recentlyEnded"].flatMap((section) =>
    (doc[section] ?? []).map((entry) => ({ ...entry, section })),
  );

  let matched = 0;
  let added = 0;
  await db().transaction(async (tx) => {
    const existing = await tx.select({ id: schema.programs.id, slug: schema.programs.slug, name: schema.programs.name }).from(schema.programs);
    const byName = new Map<string, number>();
    for (const p of existing) {
      byName.set(normalise(p.slug), p.id);
      byName.set(normalise(p.name), p.id);
    }

    for (const entry of entries) {
      if (!entry.name) continue;
      const site = subdomain(entry.website);
      const id = byName.get(normalise(entry.name)) ?? (site ? byName.get(normalise(site)) : undefined);
      const values = {
        status: entry.section === "recentlyEnded" ? "ended" : (entry.status ?? null),
        description: plain(entry.description),
        website: link(entry.website),
        slackChannel: entry.slackChannel ?? null,
        slackUrl: link(entry.slack),
        opens: day(entry.opens),
        deadline: day(entry.deadline),
        endsAt: day(entry.ended),
        catalog: {
          section: entry.section,
          about: plain(entry.detailedDescription),
          steps: list(entry.steps),
          details: list(entry.details),
          requirements: list(entry.requirements),
          participants: typeof entry.participants === "number" ? entry.participants : null,
        },
      };
      if (id === undefined) {
        const slug = slugify(entry.name);
        if (!slug) continue;
        const [row] = await tx
          .insert(schema.programs)
          .values({ slug, name: entry.name, ...values })
          .onConflictDoUpdate({ target: schema.programs.slug, set: values })
          .returning({ id: schema.programs.id });
        byName.set(normalise(entry.name), row!.id);
        added += 1;
      } else {
        await tx.update(schema.programs).set(values).where(eq(schema.programs.id, id));
        matched += 1;
      }
    }
    await saveMeta(tx, "source:catalog", { url: URL_YML, rows: entries.length });
  });
  return `${entries.length} entries, ${matched} matched, ${added} added`;
}
