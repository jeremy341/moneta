import assert from "node:assert/strict";
import test from "node:test";
import { followTheMoney } from "./money-flow.ts";

test("money flows from sources through programs to spending", () => {
  const part = (program: string, side: "in" | "out", name: string, cents: number) => ({ program, side, name, cents });
  const { nodes, links } = followTheMoney(
    [
      part("Boba", "in", "From Fund", 10_000),
      part("Boba", "in", "Donations", 500),
      part("Boba", "out", "Card charges", 4_000),
      part("Tiny", "in", "Invoices", 100),
      part("Tiny", "out", "Checks", 300),
      part("Tiny", "out", "Checks", 0),
    ],
    { sources: 2, programs: 1, spending: 1 },
  );
  assert.deepEqual(links, [
    { source: "From Fund", target: "Boba", value: 100 },
    { source: "Donations", target: "Boba", value: 5 },
    { source: "Boba", target: "Card charges", value: 40 },
    { source: "Other sources", target: "Other programs", value: 1 },
    { source: "Other programs", target: "Other spending", value: 3 },
    { source: "Boba", target: "Still in HCB", value: 65 },
  ]);
  assert.equal(new Set(nodes.map((n) => n.name)).size, nodes.length);
});

test("money that is both a source and a cost does not loop the chart", () => {
  const { links } = followTheMoney([
    { program: "Boba", side: "in", name: "Bank transactions", cents: 500 },
    { program: "Boba", side: "out", name: "Bank transactions", cents: 200 },
  ]);
  assert.deepEqual(
    links.map((l) => `${l.source} > ${l.target}`),
    ["Bank transactions > Boba", "Boba > Bank transactions (out)", "Boba > Still in HCB"],
  );
});
