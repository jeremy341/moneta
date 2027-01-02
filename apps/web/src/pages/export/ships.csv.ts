import { readShipQuery, shipExport } from "@moneta/db";
import type { APIRoute } from "astro";
import { csvResponse } from "../../lib/csv";

// The same search as /ships, up to the row limit. Names and links are written by participants;
// csvResponse keeps a spreadsheet from running them as formulas.
export const GET: APIRoute = async ({ url }) => {
  const rows = await shipExport(readShipQuery(url.searchParams));
  const response = csvResponse(
    "moneta-ships.csv",
    ["project", "program_slug", "program", "approved", "approved_hours", "github_stars", "country", "demo_url", "code_url", "person"],
    rows.map((s) => [
      s.name, s.programSlug, s.programName, s.approvedAt, s.hours, s.stars,
      s.country === "??" ? null : s.country, s.demoUrl, s.codeUrl, s.personSlug,
    ]),
  );
  // The file names people's pages, so it stays out of search engines like they do.
  response.headers.set("x-robots-tag", "noindex");
  return response;
};
