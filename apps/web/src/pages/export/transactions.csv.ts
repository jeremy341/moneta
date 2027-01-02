import { feed } from "@moneta/db";
import type { APIRoute } from "astro";
import { csvResponse } from "../../lib/csv";

export const GET: APIRoute = async ({ url }) => {
  const direction = url.searchParams.get("direction");
  const transactions = await feed({
    direction: direction === "in" || direction === "out" ? direction : undefined,
    type: url.searchParams.get("type") || undefined,
    program: url.searchParams.get("program") || undefined,
  });
  return csvResponse(
    "moneta-transactions.csv",
    ["id", "date", "category", "amount_usd_actual", "program"],
    transactions.map((t) => [t.id, t.date, t.type, t.amountCents / 100, t.program]),
  );
};
