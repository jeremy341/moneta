import assert from "node:assert/strict";
import test from "node:test";
import { firstNinetyDays, similarPrograms } from "./similar.ts";

test("programs are alike by what sets them apart", () => {
  const profile = (id: number, games: number, hardware: number) => ({
    id,
    features: [{ Games: games, Electronics: hardware, Websites: 10 }],
  });
  const found = similarPrograms([profile(1, 20, 0), profile(2, 30, 1), profile(3, 0, 20), profile(4, 1, 30)], 3);
  assert.deepEqual(
    found.map((p) => p.id),
    [4],
  );
  assert.deepEqual(similarPrograms([profile(1, 1, 1)], 9), []);
});

test("how much of a program came in its first 90 days", () => {
  const days = [
    { date: "2026-01-01", ships: 6 },
    { date: "2026-03-31", ships: 2 },
    { date: "2026-04-01", ships: 2 },
  ];
  assert.equal(firstNinetyDays(days, "2026-06-01"), 0.8);
  assert.equal(firstNinetyDays(days, "2026-02-01"), null);
  assert.equal(firstNinetyDays([], "2026-06-01"), null);
});
