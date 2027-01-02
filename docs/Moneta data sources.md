# Moneta: where hours come from

What we found on 2 January 2027 about Ships and the other sources of hours. Each point was checked against public pages, open endpoints or the projects' source code. Where it was only read in source code, it says so.

## Short version

- Ships has **one record for each time a project was approved**, not one per project. A project's hours are the sum of its records.
- Later ships often **never reach Ships**, so the sum can be far too low. Public data does not show why.
- The Ships API stays our main source. Stardance hours are marked "may be incomplete".

## Ships

- Ships copies Unified's "Approved Projects" one row at a time, with no merging (from `hackclub/ships` source).
- The old `/api/v1/ysws_entries?all=true` is open and has no field the new API lacks. One difference (from source): its `hours` takes the reviewer's "Override Hours Spent" when set, rounded to a whole number, while the new API always gives "Hours Spent". Of 74,193 ships compared, 1 differed by more than rounding, and the old figure was the lower one.
- **Moneta does not use the old API:** it is being retired, and its display name can fall back to part of an email address.
- In `/api/v2/ships/changes` a removed record is only `{"type": "remove", "id": ...}`, so there is no way to see what it was. The page limit is 100.
- `/api/v2/search` takes `per_page`, not `limit`.

## Stardance

- **10 hour rule:** payout counts at most 10 hours of one devlog (`MAX_PAYOUT_HOURS_PER_DEVLOG`, from source, since June 2026). We did not find that cap in the step that sends hours to Unified.
- **No open API.** `/sitemap.xml` lists the shipped projects (7,275), and each `/projects/{id}` page shows every devlog's time and each ship's status. A ship without "Pending review" or "Changes requested" is approved. Approval of a single devlog is not public.
- **Key API:** `/api/v1/projects` and `/api/v1/devlogs` need a personal key. They return a project's ship status and devlog times, but no ships and no approved hours (from source, not called).

### Example

Poorup (Stardance project 8111) has 5 approved ships: 214 h of devlogs, 162 h with the 10 hour rule. Ships has one record with 13.22 h.

### How common it is

A random sample of 457 project pages. Devlog time is capped at 10 hours per devlog, and is not the same as hours a reviewer approved.

| Projects with 2 or more approved ships | Count |
|---|---|
| In the sample | 57 |
| Not in Ships at all | 11 |
| In Ships with one record | 45 |
| In Ships with two records | 1 |

For the 46 in Ships: 2,037 h of devlog time on Stardance, 929 h in Ships.

## Other programs

About 25 of the larger programs were looked at, out of 375.

| Program | What is open | Found |
|---|---|---|
| Fallout | `fallout.hackclub.com/api/v1/projects`, logged time | 524 of 529 repositories matched: 15,266 h approved, 17,553 h logged |
| Macondo | `macondo.hackclub.com/api/explore/projects`, then `/api/projects/{id}` | 803 of 1,576 repositories matched: 21,457 h approved, 27,613 h logged. Projects without journals are not listed |
| Forge | Public list | About the same hours as Ships |
| Flavortown | Needs its own key | Not read |
| Stasis, Pixl, Shipwrecked, Summer of Making | Need sign-in | Not read |
| Siege | Public beta endpoint answered 504 | Not read |
| Live, Hideout | No public project list found | Not read |

Logged time includes work that is waiting or was never sent in, so it is shown next to approved hours and never added to totals. In Terra, Stasis, Fallout and Blueprint, later approvals do reach Ships. Hackatime is tracked time for each person and is not used.

## What the code does

- `npm run collect -- logged` reads Fallout and Macondo into `logged_projects`. It reads Stardance only when asked for with `LOGGED_SITE=stardance` or `STARDANCE_PROJECT=<id>`.
- `npm run collect -- ships` reads Ships. Where `logged_projects` has approved Stardance time for a repository and it is higher, the newest record gets the difference and `ships.ships_hours` keeps what Ships holds.
- So far only Poorup is meant to be counted that way. Read one project with `STARDANCE_PROJECT=<id> LOGGED_SITE=stardance npm run collect -- logged`, then run `ships`.
- **Careful:** `LOGGED_SITE=stardance` without a project number reads every Stardance page (about 2 hours), and the next `ships` run then counts Stardance time for all of them.
