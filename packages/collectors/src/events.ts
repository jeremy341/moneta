// Public Hack Club events. Hosts are people, so only the title and time are kept.
import { db, schema } from "@moneta/db";
import { eq } from "drizzle-orm";
import { getJson } from "./http.ts";
import { insertAll, newSource, normalise, saveMeta } from "./util.ts";

const API = "https://events.hackclub.com/api/events/all";

interface Event {
  title?: string;
  slug?: string;
  start?: string;
  end?: string;
  youtube?: string | null;
  tags?: (string | { name?: string })[] | null;
  ama?: boolean;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function importEvents() {
  // "Ask me anything" events are about a guest, not a program.
  const list = (await getJson<Event[]>(API, 500)).filter((e) => e.title && e.start && !e.ama);

  let linked = 0;
  await db().transaction(async (tx) => {
    const programs = await tx.select({ id: schema.programs.id, name: schema.programs.name }).from(schema.programs);
    // Longest names first, so "Summer of Making" wins over a shorter name inside it.
    const words = programs
      .filter((p) => p.name.length >= 4)
      .sort((a, b) => b.name.length - a.name.length)
      .map((p) => ({ id: p.id, key: normalise(p.name), pattern: new RegExp(`(^|\\W)${escape(p.name)}($|\\W)`) }));

    await tx.delete(schema.events);
    await tx.delete(schema.sources).where(eq(schema.sources.url, API));
    const sourceId = await newSource(tx, API);
    const rows = list.map((event) => {
      const tags = (event.tags ?? []).map((t) => normalise(typeof t === "string" ? t : (t.name ?? "")));
      const program = words.find((p) => tags.includes(p.key)) ?? words.find((p) => p.pattern.test(event.title!));
      if (program) linked += 1;
      return {
        programId: program?.id ?? null,
        title: event.title!,
        startsAt: new Date(event.start!),
        endsAt: event.end ? new Date(event.end) : null,
        slug: event.slug ?? null,
        video: event.youtube && /^https?:\/\//.test(event.youtube) ? event.youtube : null,
        sourceId,
      };
    });
    await insertAll(rows, (batch) => tx.insert(schema.events).values(batch));
    await saveMeta(tx, "source:events", { url: API, rows: rows.length });
  });
  return `${list.length} events, ${linked} linked to a program`;
}
