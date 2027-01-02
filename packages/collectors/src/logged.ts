// Reads the time each program's own site logs on the repos Ships lists under that program. Ships only
// has the submissions that reached Hack Club's approved list, and a project's later work is often
// missing. Only each project's number, repository and times are kept: no text and no people.
//
// None of these needs a key: Fallout and Macondo have open APIs, and Stardance has public project pages.
// Other large programs were checked on 2027-01-02: Forge shows the same hours as Ships, and the
// rest have no open list of hours, or need a key of their own.
import { db, repoKey, schema } from "@moneta/db";
import { eq, sql } from "drizzle-orm";
import { getJson, request } from "./http.ts";
import { insertAll } from "./util.ts";

const STARDANCE = "https://stardance.hackclub.com";
const FALLOUT = "https://fallout.hackclub.com/api/v1";
const MACONDO = "https://macondo.hackclub.com/api";
/** Under Stardance's limit of 600 requests in 5 minutes. The other sites publish no limit. */
const GAP = 1100;

const { loggedProjects } = schema;
type Row = typeof loggedProjects.$inferInsert;

async function reposOf(program: string) {
  const codes = await db()
    .select({ code: schema.ships.codeUrl })
    .from(schema.ships)
    .innerJoin(schema.programs, eq(schema.programs.id, schema.ships.programId))
    .where(eq(schema.programs.shipsId, program));
  return new Set(codes.flatMap((row) => repoKey(row.code) ?? []));
}

/** Saves rows, leaving the time already read alone when a row brings none. */
async function store(rows: Row[]) {
  await insertAll(rows, (batch) =>
    db()
      .insert(loggedProjects)
      .values(batch)
      .onConflictDoUpdate({
        target: [loggedProjects.program, loggedProjects.projectId],
        set: {
          repo: sql`excluded.repo`,
          marker: sql`excluded.marker`,
          seconds: sql`coalesce(excluded.seconds, ${loggedProjects.seconds})`,
          approvedSeconds: sql`coalesce(excluded.approved_seconds, ${loggedProjects.approvedSeconds})`,
        },
      }),
  );
}

async function fallout() {
  const wanted = await reposOf("fallout");
  const rows: Row[] = [];
  let cursor: string | null = null;
  do {
    const body: {
      data: { id: number; repo_link: string | null; time_logged: number }[];
      pagination: { next_cursor: string | null };
    } = await getJson(`${FALLOUT}/projects?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, GAP);
    for (const p of body.data) {
      const repo = repoKey(p.repo_link);
      if (repo && wanted.has(repo)) rows.push({ program: "fallout", projectId: p.id, repo, seconds: Math.round(p.time_logged) });
    }
    cursor = body.pagination.next_cursor;
  } while (cursor);
  await store(rows);
  return rows.length;
}

/** Macondo's list has no repository or hours, so each shipped project is opened once, and again when it changes. */
async function macondo() {
  const wanted = await reposOf("macondo");
  const known = new Map(
    (await db().select().from(loggedProjects).where(eq(loggedProjects.program, "macondo"))).map((p) => [p.projectId, p.marker]),
  );
  let cursor: number | null = 0;
  let found = 0;
  while (cursor !== null) {
    const body: { items: { id: number; updated_at: string | null }[]; next_cursor: number | null } = await getJson(
      `${MACONDO}/explore/projects?limit=60&sort=newest&cursor=${cursor}`,
      GAP,
    );
    for (const item of body.items) {
      if (known.has(item.id) && known.get(item.id) === item.updated_at) continue;
      const detail: { project?: Detail } & Detail = await getJson(`${MACONDO}/projects/${item.id}`, GAP);
      const p = detail.project ?? detail;
      const repo = repoKey(p.repository_url ?? null);
      if (!repo || !wanted.has(repo)) continue;
      await store([
        { program: "macondo", projectId: item.id, repo, seconds: Math.round(Number(p.public_total_hours ?? 0) * 3600), marker: item.updated_at },
      ]);
      if (++found % 100 === 0) console.log(`logged: ${found} Macondo projects read`);
    }
    cursor = body.next_cursor;
  }
  return found;
}
interface Detail {
  repository_url?: string | null;
  public_total_hours?: number | null;
}

/** The text of one of Stardance's public pages. */
const page = (path: string) => request(`${STARDANCE}${path}`, GAP, (response) => response.text());

const unescapeHtml = (text: string) => text.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');

/** Stardance counts at most this much of one devlog (its payout rule since June 2026). */
const DEVLOG_CAP = 10 * 3600;

const count = (html: string, label: string) =>
  Number(html.match(new RegExp(`stats-num">\\s*([\\d,]+)\\s*</strong>\\s*<span class="project-show__stats-label">${label}`))?.[1]?.replaceAll(",", "") ?? NaN);

const seconds = (time: string) => {
  const part = (unit: string) => Number(time.match(new RegExp(`(\\d+)${unit}`))?.[1] ?? 0);
  return part("h") * 3600 + part("m") * 60 + part("s");
};

/**
 * The repository a project page shows, the time of its devlogs with each one capped, and how much of
 * that is in approved ships. Null for a page that shows no project. The times are null when the page
 * does not list every devlog.
 */
function readProject(html: string) {
  const devlogs = count(html, "Devlog");
  if (Number.isNaN(devlogs)) return null;
  // The page lists devlogs and ships. Oldest first, each ship covers the devlogs since the one before.
  const cards = html
    .split(/(?=<article\b)/)
    .slice(1)
    .flatMap((card) => {
      const at = card.match(/feed-post-card__time" datetime="([^"]+)"/)?.[1];
      return at ? [{ at, card }] : [];
    })
    .sort((a, b) => a.at.localeCompare(b.at));
  let logged = 0;
  let approved = 0;
  let waiting = 0;
  let listed = 0;
  for (const { card } of cards) {
    const time = card.match(/feed-post-card__duration">([^<]*?)\s*logged\s*</)?.[1];
    if (time) {
      const counted = Math.min(seconds(time), DEVLOG_CAP);
      logged += counted;
      waiting += counted;
      listed += 1;
    } else if (card.includes("latest-ship-stats")) {
      // A ship with neither mark is approved. Hardware ships also say when fewer hours were.
      if (!/latest-ship-status[^>]*>\s*(Pending review|Changes requested)/.test(card)) {
        const fewer = card.match(/\(([\d.,]+)h approved\)/)?.[1];
        approved += fewer ? Math.min(waiting, Number(fewer.replaceAll(",", "")) * 3600) : waiting;
      }
      waiting = 0;
    }
  }
  const link = html.match(/project-show__pill--github"[^>]*?href="([^"]+)"/)?.[1];
  const whole = listed === devlogs;
  return {
    repo: repoKey(link ? unescapeHtml(link) : null) ?? "",
    seconds: whole ? logged : null,
    approvedSeconds: whole ? Math.round(approved) : null,
  };
}

/**
 * Stardance has no open API, but its sitemap lists every shipped project and each project page shows
 * the repository and the time of each devlog. A page is read once, and again when the sitemap says it changed, so
 * an interrupted run carries on where it stopped.
 */
async function stardance() {
  // STARDANCE_PROJECT=<number> reads that one project only.
  const only = process.env.STARDANCE_PROJECT;
  const listed = only
    ? [{ id: Number(only), changed: "" }]
    : [...(await page("/sitemap.xml")).matchAll(/\/projects\/(\d+)<\/loc>\s*<lastmod>([^<]*)</g)].map((m) => ({ id: Number(m[1]), changed: m[2]! }));
  if (!listed.length) throw new Error("the sitemap listed no projects");

  const known = new Map(
    (await db().select().from(loggedProjects).where(eq(loggedProjects.program, "stardance"))).map((p) => [p.projectId, p.marker]),
  );
  const unread = listed.filter((p) => only || known.get(p.id) !== p.changed);
  let read = 0;
  let missed = 0;
  for (const { id, changed } of unread) {
    let found: ReturnType<typeof readProject> = null;
    try {
      found = readProject(await page(`/projects/${id}`));
    } catch (error) {
      // A project deleted or hidden since the sitemap was built.
      if (!(error instanceof Error && /^40[34] /.test(error.message))) throw error;
    }
    if (!found) {
      // Many misses and no hit means the page changed, not that the projects went away.
      if (++missed >= 20 && !read) throw new Error("no hours found on any project page");
      continue;
    }
    await store([{ program: "stardance", projectId: id, marker: changed, ...found }]);
    if (++read % 250 === 0) console.log(`logged: ${read} of ${unread.length} Stardance pages read`);
  }
  return read;
}

export async function importLogged() {
  const parts: string[] = [];
  const failed: string[] = [];
  const sites = [
    ["Fallout", fallout],
    ["Macondo", macondo],
    ["Stardance", stardance],
  ] as const;
  // LOGGED_SITE=stardance reads that one site only. Stardance is read only when asked for, by that or
  // by STARDANCE_PROJECT: it is thousands of pages, and the next Ships run counts what it finds.
  const asked = process.env.LOGGED_SITE?.toLowerCase();
  const wanted = (name: string) => {
    if (asked) return name.toLowerCase() === asked;
    return name !== "Stardance" || !!process.env.STARDANCE_PROJECT;
  };
  // One site being down must not stop the others.
  for (const [name, job] of sites.filter(([name]) => wanted(name))) {
    try {
      parts.push(`${name} ${await job()} projects`);
    } catch (error) {
      failed.push(`${name}: ${error instanceof Error ? error.message : error}`);
    }
  }
  if (failed.length) throw new Error([...failed, ...parts].join("; "));
  return parts.join("; ");
}
