import assert from "node:assert/strict";
import test from "node:test";
import { lineType, moved, moves, type StoredTransfer } from "./transfers.ts";

const own = "org_own";

test("a transfer that never happened did not move money", () => {
  const transfer = { id: "xfr_1", amount_cents: 100, date: "2026-01-02" };
  assert.equal(moved({ ...transfer, status: "fulfilled" }), true);
  for (const status of ["rejected", "canceled", "errored", "scheduled", "pending"]) {
    assert.equal(moved({ ...transfer, status }), false, status);
  }
});

test("money set aside on a card grant and coming back is not a transfer to anyone", () => {
  const sources = new Map([
    ["xfr_grant", own],
    ["xfr_other", "org_fund"],
  ]);
  const line = (amount_cents: number, id: string) => ({ type: "transfer", amount_cents, transfer: { id } });
  assert.equal(lineType(own, line(500, "xfr_grant"), sources), "card_grant_return");
  assert.equal(lineType(own, line(-500, "xfr_grant"), sources), "card_grant");
  // Received from another organization, and sent to one (not on our own list).
  assert.equal(lineType(own, line(500, "xfr_other"), sources), "transfer");
  assert.equal(lineType(own, line(-500, "xfr_sent"), sources), "transfer");
  assert.equal(lineType(own, { type: "card_charge", amount_cents: -5 }, sources), "card_charge");
});

test("money received and sent between organizations", () => {
  const stored = (id: string, fromOrg: string | null, toOrg: string | null, cents: number): [string, StoredTransfer] => [
    id,
    { fromOrg, toOrg, date: "2026-03-14", cents },
  ];
  const received = new Map([
    stored("xfr_fund", "org_fund", own, 10_000),
    stored("xfr_hidden", null, own, 300),
    stored("xfr_self", own, own, 900),
    stored("xfr_back", own, "org_fund", 2_000),
    stored("xfr_unknown", own, null, 50),
  ]);
  const sent = (transferId: string, amountCents: number) => ({ orgId: own, date: "2026-04-02", amountCents, transferId });
  assert.deepEqual(moves(new Set([own]), received, [sent("xfr_back", -2_000), sent("xfr_unknown", -50), sent("xfr_self", -900)]), [
    { orgId: own, direction: "in", other: "org_fund", month: "2026-03-01", cents: 10_000 },
    { orgId: own, direction: "in", other: null, month: "2026-03-01", cents: 300 },
    { orgId: own, direction: "out", other: "org_fund", month: "2026-04-01", cents: 2_000 },
    { orgId: own, direction: "out", other: null, month: "2026-04-01", cents: 50 },
  ]);
});
