import assert from "node:assert/strict";
import { test } from "node:test";
import { matchOrgs } from "./match.ts";

const programs = [
  { id: 1, slug: "boba-drops", name: "Boba Drops" },
  { id: 2, slug: "fallout", name: "Fallout" },
  { id: 3, slug: "summer-of-making", name: "Summer of Making" },
];
const org = (name: string, slug: string, category: string | null = "hack_club_hq") => ({ name, slug, category });

test("a program's org is named YSWS - program, or is an HQ org with its name", () => {
  const boba = org("YSWS - Boba Drops", "ysws-boba-drops");
  const fallout = org("Fallout", "fallout");
  assert.deepEqual(matchOrgs([fallout, boba], programs), new Map([[1, boba], [2, fallout]]));
});

test("the YSWS name wins over a plain HQ org", () => {
  const plain = org("Boba Drops", "boba-drops");
  const ysws = org("YSWS - Boba Drops", "ysws-boba");
  assert.equal(matchOrgs([plain, ysws], programs).get(1), ysws);
});

test("another year's org, or somebody else's with the same name, is not the program's", () => {
  const other = [org("Summer of Making 2020", "summer-of-making"), org("Fallout", "fallout", "nonprofit")];
  assert.equal(matchOrgs(other, programs).size, 0);
});
