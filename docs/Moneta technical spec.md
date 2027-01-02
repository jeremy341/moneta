# Moneta: Technical Spec

*A public analytics platform for every YSWS. "Moneta remembers every dollar."*

Status: draft v1, 1 January 2027

---

## 1. Goal

One place that answers, for any YSWS (live or ended): what it offered, what shipped, what it likely cost, what it paid and what changed.

**Not in scope:** profiles of individual participants, private or deleted data, anything that writes to Hack Club systems.

## 2. Features

| Area | Feature | Release |
|---|---|---|
| Explore | Program directory with search and filters | 1 |
| Explore | Program page: dates, category, time tracker, tracking start, team rules, links | 1 |
| Money | Budget estimate (approved hours × $8.50) | 1 |
| Activity | Ships, hours and shippers over time | 1 |
| Money | HCB actuals: income, spending, transfers, balance | 2 |
| Money | Org pages, transaction search, fines | 2 |
| Access | Public API, MCP server, data export | 3 |
| Compare | Side by side, leaderboards, best rate overall and per item | 3 |
| History | Rates, shops, rules, change log | 4 |
| Activity | Announcements and events marked on charts | 4 |
| Money | Money map (graph of transfers) | 4 |
| Extras | Draft check, alerts, corrections | 4 |

## 3. Data sources

### 3.1 Ships API (main source for output)

- Docs: https://ships.hackclub.com/docs
- Spec: https://ships.hackclub.com/api/v2/openapi.json

| Endpoint | Use |
|---|---|
| `GET /programs`, `GET /programs/{id}` | Ships, hours, shippers, approval dates, countries |
| `GET /stats`, `GET /stats/timeseries` | Totals and activity over time |
| `GET /ships`, `GET /ships/{id}` | Project records, repo links |
| `GET /ships/changes` | Incremental sync |
| `GET /exports/ships.ndjson.gz` | First full load (10 per hour) |
| `GET /fines` | Fines by program |

Limits for most endpoints: 60/min without a key, 600/min with one. Search: 30 and 120. Auth: `Authorization: Bearer <key>`.

Do **not** use the `/users` endpoints.

### 3.2 HCB API (actual money)

- Docs: https://hcb.hackclub.com/docs/api/v3
- Guide: https://help.hcb.hackclub.com/en/articles/15410633-how-do-i-use-the-hcb-api
- Free, read-only, no key. Only organizations with Transparency Mode on.
- Example: https://hcb.hackclub.com/api/v3/organizations/org_a29uVj.json

Expected endpoints (**not yet verified, check the docs before coding**):

- `/api/v3/organizations` and `/organizations/{id}`
- `/organizations/{id}/transactions`
- `/organizations/{id}/donations`, `/invoices`, `/transfers`, `/ach_transfers`, `/checks`, `/card_charges`

Also check pagination and rate limits there.

### 3.3 Events APIs

**Hack Club Events** (AMAs, workshops, program calls). Docs: https://events.hackclub.com/data/

- `GET /api/events/upcoming`, `/api/events/upcoming-monthly`
- `GET /api/events/all`, `/api/events/all-monthly`
- `GET /api/amas`
- Filter: `?tags=stardance` (comma-separated)
- Fields: id, slug, title, desc, leader, cal, start, end, youtube, ama, avatar, tags

Use: mark events on activity charts, matched to programs by tag or title.

**Hackathons** (high school hackathons). Docs: https://hackathons.hackclub.com/data/

- `GET /api/events/upcoming`, `/api/events/all`
- Terms: credit "Hack Club Hackathons" with a link to the site.

**Hack Club site API.** Docs: https://hackclub.com/api/v1/docs (events under `/api/v1/events`). Check how it overlaps with the two above before using it.

### 3.4 Program information

| Source | Link | Use |
|---|---|---|
| YSWS Catalog data | https://ysws.hackclub.com/data.yml | Names, status, dates, links, descriptions |
| YSWS Catalog repo | https://github.com/hackclub/YSWS-Catalog | Git history of program entries |
| Program websites | per program | Rates, shop, rules |

Rates and shop prices have no common API. Enter them by hand at first, each with a source link and date.

### 3.5 History and code

| Source | Link | Use |
|---|---|---|
| Wayback availability API | https://archive.org/help/wayback_api.php | Closest snapshot of a page |
| Wayback CDX API | https://github.com/internetarchive/wayback/blob/ARI-4010/wayback-cdx-server/README.md | All snapshots of a page |
| Hack Club archive | https://archive.hackclub.com | Archived project links (no read docs found) |
| GitHub REST API | https://docs.github.com/en/rest/repos/repos | Program repos, stars, history |

### 3.6 Optional

- Hackatime API: https://hackatime.hackclub.com/docs/api/endpoints. Mostly per-user, so only use program-level data if any exists.
- Slack announcements: add important ones by hand as chart markers. No message scraping.

## 4. References (learn from, don't depend on)

| Project | Links | Take |
|---|---|---|
| HCBScan (Rowan / 3kh0) | https://hcbscan.3kh0.net · https://github.com/3kh0/hcbscan | Org search and pages. Nuxt/Vue, GPL-3.0 |
| HCB Search (Miggy) | https://hcbsearch.shymike.dev · https://github.com/ImShyMike/hcbsearch | Search, charts, history replay, MCP. License unchecked |
| skywatch | https://github.com/JosTheDude/skywatch | Budget against true spend |
| runway | https://github.com/alextheradu/runway | Free-to-spend logic, currency in circulation |
| Ships | https://github.com/hackclub/ships | Stats pages |
| Data warehouse | https://github.com/hackclub/data-warehouse | How HQ computes sign-ups and spend |
| HCB MCP (HQ) | https://github.com/hackclub/hcb-cli-and-mcp | MCP design. Needs login, not a data source |

Copying GPL-3.0 code, including a line-by-line translation, would likely put Moneta under GPL-3.0. Writing our own code against the APIs avoids that.

Ship posts: [HCBScan](https://hackclub.enterprise.slack.com/archives/C0M8PUPU6/p1738187949429879) and [HCB Search](https://hackclub.enterprise.slack.com/archives/C0M8PUPU6/p1796845322012509). Full feature list: `Moneta features.md`.

## 5. Tech stack

| Part | Choice |
|---|---|
| Website | Astro + TypeScript, React only for interactive parts |
| API | Hono |
| MCP | Official MCP TypeScript SDK |
| Database | PostgreSQL + Drizzle ORM |
| Collectors | TypeScript, run by cron |
| Styling | Tailwind |
| Charts | uPlot (time series), ECharts (money map, loaded on demand) |
| Hosting | One server, Docker Compose, caching proxy |

## 6. Architecture

```
Sources -> collectors -> raw tables -> matching + estimates -> summary tables
                                                                   |
                                              query layer -> website / API / MCP
```

Visitor requests never call an outside API.

### Suggested sync schedule

| Job | Frequency |
|---|---|
| Ships changes | every 15 minutes |
| Events | hourly |
| HCB organizations and transactions | every 6 hours |
| Catalog, GitHub | daily |
| Wayback snapshots | weekly |

## 7. Data model

| Table | Key fields |
|---|---|
| `programs` | id, slug, name, status, starts_at, ends_at, category, tracker, tracking_since, teams |
| `program_aliases` | program_id, source, external_name |
| `activity_daily` | program_id, date, ships, hours, shippers |
| `hcb_orgs` | id, slug, name, balance_cents |
| `transactions` | id, org_id, date, amount_cents, type, program_id (nullable), match_method |
| `rates` | program_id, cents_per_hour, kind, valid_from, valid_to, source_id |
| `shop_items` | program_id, name, price, currency, valid_from, source_id |
| `events` | id, program_id (nullable), title, starts_at, source_id |
| `sources` | id, url, fetched_at, label (actual / published / estimate) |
| `raw_responses` | source, fetched_at, body |

Money is always stored as integer cents.

## 8. Calculations

| Value | Formula | Label |
|---|---|---|
| Program budget | approved hours × $8.50 | estimate |
| Paid to participants | approved hours × hourly rate | estimate |
| Remainder | budget - participant payout | estimate |
| Actual spend | sum of matched HCB outgoing transactions | actual |
| Cost per hour | actual spend ÷ approved hours | actual over Ships hours |

Notes:

- Confirm that Ships hours equal the approved hours the $8.50 rate applies to.
- Apply the rate that was valid when the hours were approved, if known.
- Unspent shop currency makes real payouts lower than the estimate.
- A budget from HQ is not revenue the program "earned".
- Where actuals exist, show the gap between estimate and actual.

### Transaction matching

1. Org belongs to one program: assign all.
2. Shared org: match by memo, tag or grant pattern.
3. Otherwise: leave as "unassigned" and show the total.
4. Allow manual overrides, kept across re-runs.

## 9. Public API and MCP

Read-only. One query layer serves both.

| API | MCP tool |
|---|---|
| `GET /programs` | `search_programs` |
| `GET /programs/{id}` | `get_program` |
| `GET /programs/{id}/activity` | `get_activity` |
| `GET /programs/{id}/money` | `get_money_flow` |
| `GET /compare` | `compare_programs` |
| `GET /orgs/{slug}` | `get_org` |
| `GET /events` | `list_events` |
| `POST /drafts/check` | `check_draft` |

Every value carries source, date and label. Add rate limits and optional keys.

## 10. Privacy and safety

- Totals only. No people search, leaderboards of people or per-person pages.
- Strip personal names from transaction memos before display.
- Drop user fields (Slack ids, GitHub usernames) when importing ships, unless strictly needed to count.
- Organizers: only the publicly credited name or handle.
- No private or deleted repos.
- Report exposed personal data or secrets instead of storing them.
- Handle removal requests.

## 11. Performance targets

- API response under 100 ms (cached).
- Main content visible within 1 second.
- Precomputed totals, indexed and paginated lists.

## 12. Milestones

1. **Directory:** Catalog + Ships import, name matching, program pages, budget estimates, activity charts.
2. **Money:** HCB import, transaction matching, actuals, org pages.
3. **Access:** API, MCP, compare, leaderboards.
4. **History:** rates and shops over time, events, money map, draft check, alerts.

## 13. Open questions

- License for Moneta.
- HCB v3 endpoints, pagination and limits.
- Are Ships hours the right basis for the estimate?
- HCB Search license.
- Which server, and who builds which part?
