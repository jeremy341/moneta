// Whether an organization has to be read from HCB again, going by the figures its list entry shows.
import type { schema } from "@moneta/db";

/** An organization whose money has not moved is still read again after this long. */
export const REREAD_AFTER = 24 * 60 * 60 * 1000;

export type Figures = [balance: number | null, raised: number | null, fee: number | null, incoming: number | null];

/** True when what is stored still stands: same money, nothing was pending, and read lately. */
export function unchanged(
  stored: { programId: number | null; balanceCents: number | null; raisedCents: number | null; info: schema.OrgInfo | null } | undefined,
  programId: number,
  [balance, raised, fee, incoming]: Figures,
  now = Date.now(),
) {
  const read = stored?.info?.read;
  if (!stored || !read || stored.programId !== programId || read.pending) return false;
  // A pending line that settles changes the ledger without changing the balance, hence `pending`.
  return (
    now - Date.parse(read.at) < REREAD_AFTER &&
    stored.balanceCents === balance &&
    stored.raisedCents === raised &&
    stored.info!.feeBalanceCents === fee &&
    stored.info!.incomingCents === incoming
  );
}
