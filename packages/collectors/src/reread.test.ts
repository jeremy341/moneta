import assert from "node:assert/strict";
import test from "node:test";
import { REREAD_AFTER, unchanged } from "./reread.ts";

test("an organization is read again when its money or its state changed", () => {
  const now = Date.parse("2026-03-02T12:00:00Z");
  const info = {
    category: null,
    createdAt: null,
    feeBalanceCents: 0,
    incomingCents: 0,
    frozen: false,
    website: null,
    donationLink: null,
    read: { at: "2026-03-02T06:00:00Z", pending: 0 },
  };
  const stored = { programId: 7, balanceCents: 500, raisedCents: 900, info };
  const same: [number, number, number, number] = [500, 900, 0, 0];
  assert.equal(unchanged(stored, 7, same, now), true);
  assert.equal(unchanged(stored, 7, [400, 900, 0, 0], now), false, "money left");
  assert.equal(unchanged(stored, 7, [500, 1000, 0, 0], now), false, "money came in and left again");
  assert.equal(unchanged(stored, 8, same, now), false, "matched to another program");
  assert.equal(unchanged({ ...stored, info: { ...info, read: { ...info.read, pending: 2 } } }, 7, same, now), false);
  assert.equal(unchanged(stored, 7, same, now + REREAD_AFTER), false, "read too long ago");
  assert.equal(unchanged(undefined, 7, same, now), false);
});
