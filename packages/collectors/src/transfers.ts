// What HCB's "transfers" mean. Money moves between two organizations, or stays inside one: setting
// money aside on a card grant and getting it back are listed as transfers too.

/** One entry of an organization's transfer list. HCB lists only what came in to it. */
export interface HcbTransfer {
  id: string;
  amount_cents: number;
  date: string;
  status?: string;
  source_organization?: { id: string } | null;
}

/** Statuses of transfers whose money did not move. */
const NOT_MOVED = new Set(["rejected", "canceled", "errored", "scheduled", "pending", "under_review"]);

export const moved = (transfer: HcbTransfer) => !NOT_MOVED.has(transfer.status ?? "");

/**
 * The kind of a ledger line, telling money that stayed inside the organization apart from money
 * sent to or received from another. `sources` says where each transfer into this organization
 * came from, by transfer id.
 */
export function lineType(
  own: string,
  line: { type: string; amount_cents: number; transfer?: { id: string } | null },
  sources: Map<string, string | null>,
) {
  if (line.type !== "transfer" || !line.transfer || sources.get(line.transfer.id) !== own) return line.type;
  return line.amount_cents > 0 ? "card_grant_return" : "card_grant";
}

/** A transfer into an organization, as stored. A side is null when HCB does not show it. */
export interface StoredTransfer {
  fromOrg: string | null;
  toOrg: string | null;
  date: string;
  cents: number;
}

/** A ledger line that moved money out to another organization. */
export interface SentLine {
  orgId: string;
  date: string;
  amountCents: number;
  transferId: string | null;
}

export interface Move {
  orgId: string;
  direction: "in" | "out";
  /** The organization on the other side. Null when we do not know it. */
  other: string | null;
  month: string;
  cents: number;
}

/**
 * Money each of `orgs` received from and sent to other organizations. Received comes from its own
 * transfer list. Sent comes from its ledger, and where it went from the list of whoever received it.
 */
export function moves(orgs: Set<string>, received: Map<string, StoredTransfer>, sent: SentLine[]) {
  const found: Move[] = [];
  const month = (date: string) => `${date.slice(0, 7)}-01`;
  for (const t of received.values()) {
    if (!t.toOrg || !orgs.has(t.toOrg) || t.fromOrg === t.toOrg) continue;
    found.push({ orgId: t.toOrg, direction: "in", other: t.fromOrg, month: month(t.date), cents: Math.abs(t.cents) });
  }
  for (const line of sent) {
    if (!orgs.has(line.orgId) || line.amountCents >= 0) continue;
    const other = (line.transferId ? received.get(line.transferId)?.toOrg : null) ?? null;
    if (other === line.orgId) continue;
    found.push({ orgId: line.orgId, direction: "out", other, month: month(line.date), cents: -line.amountCents });
  }
  return found;
}
