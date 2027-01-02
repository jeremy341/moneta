import assert from "node:assert/strict";
import test from "node:test";
import { checkSize, shipperTimelines } from "./ships-api.ts";

test("an import that lost many ships is refused", () => {
  assert.doesNotThrow(() => checkSize(100, undefined));
  assert.doesNotThrow(() => checkSize(95, 100));
  assert.throws(() => checkSize(80, 100), /nothing was changed/);
});

test("only programs whose ships changed are asked for their timeline again", async () => {
  const asked: string[] = [];
  const ask = async (program: string) => {
    asked.push(program);
    return [{ period: "2026-01-01", shippers: 3 }];
  };
  const ship = (id: string) => ({ id, approved_at: "2026-01-02T00:00:00Z" });
  const programs = new Map([
    ["a", [ship("1"), ship("2")]],
    ["b", [ship("3")]],
  ]);
  const first = await shipperTimelines(programs, {}, ask);
  assert.deepEqual(asked, ["a", "b"]);

  asked.length = 0;
  // The same ships in another order are no change; a new ship is.
  programs.set("a", [ship("2"), ship("1")]);
  programs.set("b", [ship("3"), ship("4")]);
  const second = await shipperTimelines(programs, first.timelines, ask);
  assert.deepEqual(asked, ["b"]);
  assert.equal(second.asked, 1);
  assert.deepEqual(second.timelines.a, first.timelines.a);

  // A failed request keeps the old figures; with none to keep it fails.
  const down = async () => {
    throw new Error("503");
  };
  programs.set("b", [ship("3")]);
  const third = await shipperTimelines(programs, second.timelines, down);
  assert.deepEqual(third.timelines.b, second.timelines.b);
  await assert.rejects(shipperTimelines(programs, {}, down), /503/);
});
