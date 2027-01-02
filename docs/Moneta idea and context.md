# Moneta: the whole idea

Read this first. Technical details (endpoints, schema, milestones) are in `Moneta technical spec.md`.

## In one paragraph

Moneta is a public analytics platform for all Hack Club YSWS ("You Ship, We Ship") programs: think HCBScan, but for YSWS as a whole. For any program, live or ended, it shows what was offered, what participants shipped, what it likely cost, how money moved, and how things changed over time. It has a website, a full public API and an MCP server. The name comes from Moneta, the Roman goddess linked to memory and money. Tagline: "Moneta remembers every dollar."

## Who is building it

Jeremy (jeremy341), with teammate Fazin (Wind). Who builds which part is not decided.

## The problem

Information about YSWS programs is spread over Ships, HCB, the YSWS Catalog, program websites, GitHub and old web pages. Ended programs fade from view. Someone drafting a new YSWS has no easy way to see what earlier ones paid, cost or produced.

## Who it is for

- People drafting a new YSWS
- Participants comparing programs and rates
- Organizers and reviewers looking at past programs
- Developers and AI agents using the API or MCP

## How the idea developed

1. It started as a research tool for YSWS drafts: archive everything about past programs.
2. It grew into a full analytics platform: money in, money out, payouts, rates, history, org connections and events.
3. A narrow "draft checker" framing was rejected. Draft check is just one small feature.

## What it does

- **Directory:** every program, with search and filters
- **Program pages:** end date, category, time tracker, tracking start, whether teams are allowed
- **Money:** HCB actuals, spending breakdown, transfers, fines, money map
- **Budget estimates:** also for programs without a transparent HCB org
- **Activity:** ships, hours and shippers over time, with announcements marked (for example a program ending early)
- **Compare and leaderboards:** including the best hourly rate and the cheapest rate for an item
- **History:** rates, shops, rules and change logs
- **API and MCP:** everything the site shows
- **Extras:** draft check, export, alerts, corrections

## Why the name Moneta

- Jeremy wanted a female name tied to memory, from Roman or Norse myth, that fit the project. Earlier suggestions were rejected.
- Moneta was a Roman title of Juno, and the name was also used for the goddess of memory (the Greek Mnemosyne).
- The Roman mint was at the temple of Juno Moneta, and the word "money" comes from her name.
- So one name covers both halves of the project: remembering programs and following money.

## Why we decided things

| Decision | Reason |
|---|---|
| Full analytics platform, not a draft checker | Jeremy wanted to see the whole picture of every YSWS; draft checking is one use of it |
| Organized around programs | HCB tools already cover orgs and transactions; no reference we looked at joins money with output and history the same way |
| Full API and MCP | Jeremy asked for it, so other tools and AI agents can use the data |
| Own code, no HCBScan port | Jeremy did not want its Nuxt stack, and porting GPL-3.0 code would likely force that license |
| Astro instead of Next.js | Pages are mostly for reading, so shipping little JavaScript makes them fast |
| Hono | Small and fast for a read-only API |
| PostgreSQL only, no Redis or search server | Full-text search is built in, and fewer services are easier to run |
| One server, no microservices | The project is small; simple is cheaper and easier to maintain |
| uPlot, with ECharts loaded on demand | uPlot is very small; the heavier library is only needed for the money map |
| Sync in the background, precompute totals | Fast pages, and API limits are not hit by visitors |
| Label actual / published / estimate | HQ funding, advertised rates and real spending are different numbers |
| Money as integer cents | Avoids rounding errors |
| Totals only, no people search (until 2 January 2027) | Many participants are minors. Replaced, see rule 1 |
| Public sources only | Private or deleted material was not meant to be republished. Jeremy first suggested including deleted repos; the advice was to leave them out |
| No borrowed API keys | It would get around the limits and could get the project blocked |

## The core money logic

- HQ budget estimate = approved hours (from Ships) × $8.50 per approved hour.
- That is a **budget**, not revenue the program earned.
- Estimated payout = approved hours × the program's participant rate.
- Example: Phantom pays $5/h (Jeremy's figure, check it). Another program advertises $6/h plus a $2/h prize pool.
- Unspent shop currency means real payouts are lower than the estimate.
- HCB actuals only exist for organizations with Transparency Mode on.
- Label every number **actual**, **published** or **estimate**, with source and date.

## What makes it different

HCBScan and HCB Search are organized around HCB organizations and transactions. Moneta is organized around **programs**, and joins money with output, rates and history.

- From HCBScan: basic features as a reference.
- From HCB Search: most features, including people lookup since 2 January 2027 (see rule 1).
- From skywatch and runway: budget logic.

Moneta is its own code base. No HCBScan code is ported, which keeps the license choice open.

Ship posts: [HCBScan](https://hackclub.enterprise.slack.com/archives/C0M8PUPU6/p1738187949429879) and [HCB Search](https://hackclub.enterprise.slack.com/archives/C0M8PUPU6/p1796845322012509). Every feature and reference detail is in `Moneta features.md`.

## Tech direction

Priority: **lightning fast, efficient, lightweight**.

Astro + TypeScript (React only where needed), Hono, official MCP SDK, PostgreSQL + Drizzle, cron collectors, Tailwind, uPlot and ECharts, one server with Docker Compose. Next.js and Nuxt were decided against.

## Rules

1. **People pages.** Changed by Jeremy on 2 January 2027: people can be searched and have a page. The page lists the ships Ships publishes for that person (project, program, hours, dates and links), their totals and their rank. Names are the ones Ships publishes: the GitHub name a program recorded and the display name. Participants connect their GitHub and Slack accounts to Ships and make their ships public, and many of them are minors. Changed by Jeremy on 2 January 2027: where a program's own site logs more time on a project than Ships has approved, the page also shows that logged time, marked as not approved. Changed by Jeremy on 2 January 2027: time in ships that Stardance shows as approved counts as approved hours, at most 10 hours a devlog, even where Ships holds less. The page says what Ships holds. No money next to a name, and no Slack ids, emails or transaction text. Pages are marked noindex.
2. Organizers may only be shown by the name or handle they are publicly credited with.
3. Remove personal names from transaction descriptions.
4. Public sources only. No private or deleted repos.
5. Respect API rate limits. Load Ships by bulk export, then fetch changes, with one own key. Do not collect or rotate other people's keys. If the limit is too low, ask Rowan.
6. Read-only toward Hack Club systems.
7. Never call outside APIs during a visitor request.
8. Never invent numbers or endpoints. If something is unverified, say so.
9. Never send Slack messages for Jeremy. Only draft them.

## Known weak points

| Data | How reliable |
|---|---|
| HCB money | Exact, but only for transparent orgs |
| Ships and hours | Good |
| Advertised rates | Good, collected by hand |
| Rate actually paid | Estimate |
| Money per program | Partial where programs share HQ accounts |
| Sign-ups and retention | Not possible without HQ exports. Shipper counts are activity, not retention |

The hardest technical part is matching HCB transactions to programs. Keep manual corrections and an "unassigned" group.

## Build order

1. Catalog and Ships import, program pages, budget estimates
2. HCB data, transaction matching, actuals
3. API, MCP, compare
4. History, money map, draft check, alerts

## Still open

- License
- Server and who builds what
- HCB v3 endpoints and limits (not verified yet)
- Whether Ships hours are the right basis for the $8.50 estimate
- HCB Search license
