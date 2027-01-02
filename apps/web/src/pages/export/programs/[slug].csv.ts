import { programRows } from "@moneta/db";
import type { APIRoute } from "astro";
import { csvResponse } from "../../../lib/csv";
import { programMonthly } from "../../../lib/program";

export const GET: APIRoute = async ({ params }) => {
  const program = (await programRows()).find((p) => p.slug === params.slug);
  if (!program) return new Response("Program not found", { status: 404 });
  const { rows } = await programMonthly(program);
  return csvResponse(
    `moneta-${program.slug}-monthly.csv`,
    [
      "month", "ships", "approved_hours", "shippers", "new_to_hack_club_approx", "countries", "github_stars",
      "hcb_money_in_usd_actual", "hcb_money_out_usd_actual", "fines_net_usd_actual",
    ],
    rows.map((r) => [
      r.month.slice(0, 7), r.ships, Math.round(r.hours * 100) / 100, r.shippers, r.newToHackClub, r.countries, r.stars,
      r.moneyIn / 100, r.moneyOut / 100, r.fines / 100,
    ]),
  );
};
