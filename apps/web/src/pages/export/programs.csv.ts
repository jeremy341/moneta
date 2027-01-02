import { programRows } from "@moneta/db";
import type { APIRoute } from "astro";
import { csvResponse } from "../../lib/csv";

const usd = (cents: number | null) => (cents === null ? null : cents / 100);

export const GET: APIRoute = async () => {
  const programs = await programRows();
  return csvResponse(
    "moneta-programs.csv",
    ["slug", "name", "status", "category", "starts", "ends", "ships", "approved_hours", "rate_usd_published", "budget_usd_estimate", "hcb_spending_usd_actual", "sample_data"],
    programs.map((p) => [p.slug, p.name, p.status, p.category, p.startsAt, p.endsAt, p.ships, p.hours, usd(p.rateCents), usd(p.budgetCents), usd(p.spendCents), p.sample]),
  );
};
