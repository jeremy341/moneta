import assert from "node:assert/strict";
import test from "node:test";
import { briefly } from "./cache.ts";

test("an answer is shared while it is fresh, and a failure is asked again", async () => {
  let reads = 0;
  let fail = false;
  const read = briefly(async () => {
    reads += 1;
    if (fail) throw new Error("down");
    return reads;
  }, 60_000);
  assert.deepEqual(await Promise.all([read(), read()]), [1, 1]);
  assert.equal(await read(), 1);

  fail = true;
  const failing = briefly(async () => {
    reads += 1;
    if (fail) throw new Error("down");
    return reads;
  });
  await assert.rejects(failing(), /down/);
  fail = false;
  assert.equal(await failing(), 3);

  const stale = briefly(async () => ++reads, 0);
  assert.equal(await stale(), 4);
  assert.equal(await stale(), 5);
});
