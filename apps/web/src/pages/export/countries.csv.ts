import { countryRows } from "@moneta/db";
import type { APIRoute } from "astro";
import { csvResponse } from "../../lib/csv";
import { regionOf } from "../../lib/geo";

export const GET: APIRoute = async () => {
  const countries = await countryRows();
  return csvResponse(
    "moneta-countries.csv",
    ["code", "name", "region", "ships", "approved_hours", "shippers", "programs"],
    countries.map((c) => [c.code, c.name, regionOf(c.code), c.ships, c.hours, c.shippers, c.programs]),
  );
};
