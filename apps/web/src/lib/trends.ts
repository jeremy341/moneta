import { monthlyByProgram } from "@moneta/db";
import { monthRange } from "./dates";

/** Ships per month of every program, from its first month with ships to its last. */
export async function programTrends() {
  const rows = await monthlyByProgram();
  const byProgram = Map.groupBy(rows, (r) => r.programId);
  return new Map(
    [...byProgram].map(([id, mine]) => {
      const found = new Map(mine.map((r) => [r.month, r.ships]));
      return [id, monthRange(mine.map((r) => r.month)).map((m) => found.get(m) ?? 0)] as const;
    }),
  );
}
