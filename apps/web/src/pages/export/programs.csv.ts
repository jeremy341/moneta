import { programRows } from "@moneta/db";
import type { APIRoute } from "astro";
import { csvResponse } from "../../lib/csv";

const usd = (cents: number | null) => (cents === null ? null : cents / 100);

export const GET: APIRoute = async () => {
  const programs = await programRows();
  return csvResponse(
    "moneta-programs.csv",
    [
      "slug", "name", "catalog_status", "first_ship_approved", "last_ship_approved", "ships", "approved_hours", "shippers",
      "countries", "github_stars", "budget_usd_estimate", "hcb_org_matched_by_name", "hcb_money_out_usd_actual",
      "hcb_balance_usd_actual", "fines_net_usd_actual",
    ],
    programs.map((p) => [
      p.slug, p.name, p.status, p.firstApproved, p.lastApproved, p.ships, p.hours, p.shippers,
      p.countries, p.stars, usd(p.budgetCents), p.orgSlug, usd(p.spentCents),
      usd(p.balanceCents), usd(p.fineCents),
    ]),
  );
};
