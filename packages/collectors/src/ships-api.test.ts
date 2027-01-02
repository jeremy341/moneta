import assert from "node:assert/strict";
import test from "node:test";
import { checkSize } from "./ships-api.ts";

test("an import that lost many ships is refused", () => {
  assert.doesNotThrow(() => checkSize(100, undefined));
  assert.doesNotThrow(() => checkSize(95, 100));
  assert.throws(() => checkSize(80, 100), /nothing was changed/);
});
