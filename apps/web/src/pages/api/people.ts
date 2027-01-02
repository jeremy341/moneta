// Names for the Ctrl K search: a few matches for what was typed. Kept out of every page's HTML.
import { searchPeople } from "@moneta/db";
import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ url }) => {
  const q = (url.searchParams.get("q") ?? "").replaceAll("\0", "").trim().slice(0, 80);
  const headers = { "cache-control": "public, max-age=300", "x-robots-tag": "noindex" };
  if (q.length < 2) return Response.json([], { headers });
  const rows = await searchPeople(q, 8);
  return Response.json(
    rows.map((r) => ({ slug: r.slug, name: r.displayName ?? r.handle, handle: r.handle, ships: r.ships })),
    { headers },
  );
};
