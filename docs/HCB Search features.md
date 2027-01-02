# HCB Search: every feature

"Search, charts, insights and stats for HCB data."

| | |
| --- | --- |
| Live | https://hcbsearch.shymike.dev |
| MCP | https://hcbsearch.shymike.dev/mcp |
| Source | https://github.com/ImShyMike/hcbsearch |
| Read at | commit `f8e00c9` (1 Jan 2027), 376 commits, 275 files |
| Licence | **No licence file.** That means all rights reserved: do not copy its code into Moneta. |
| Stack | SvelteKit (Svelte 5), Bun, Postgres 18 with `pg_trgm`, D3 force and zoom for the network charts, Satori + resvg for preview images |
| Credits | HCB public API, hackclub/yellow_pages merchant icons, HCBScan as inspiration |

Many features here are about individual people (user pages, a person's money, "worth a look" flags). They are listed because this is a record of the whole product. Moneta's rules rule them out: totals only, never individuals.

How this file was made: read from the source code, part by part. A few public addresses were also
checked on the live site on 2 January 2027 (the main machine files, response headers, and the MCP tool
list, which returned the same 31 tools). Everything else is what the code says, not something tested.
Parts are split by layer, so a few facts appear in more than one place.

**Contents**

1. Every address
2. Pages
3. Search syntax
4. Formatting and behaviour libraries
5. Keyboard shortcuts
6. Search box and suggestions
7. Result lists and tables
8. Charts
9. Shared interface pieces
10. Theme, responsive layout and accessibility
11. MCP server
12. How figures are computed
13. Server caching and limits
14. Other server behaviour
15. Public endpoints
16. Feeds, previews and search engines
17. Security headers, cookies and caching
18. Redirects, errors and new builds
19. Data sources
20. Crawler and scheduler
21. Linking transfers, payments and grants
22. Database
23. Running and deploying it
24. Lessons for Moneta

## 1. Every address

| Address | What it is |
| --- | --- |
| `/` | Front page (bare address only); with any query parameter it is the search results |
| `/feed` | Newest transactions and activity (`?kind=`, `?before=` cursor) |
| `/rankings` | Organization rankings |
| `/stats` | Totals for all of HCB, tabs: money, growth, daily, orgs, grants |
| `/merchants` | Where organizations spend with cards |
| `/merchant/<name>` | One merchant (`?exact` for one spelling) |
| `/payee/<name>` | Everyone who paid one payee |
| `/transfers` | Network chart of money between organizations |
| `/charts/people` | Organizations linked by shared people (`/charts` redirects here) |
| `/charts/grants` | Card grant money flow |
| `/charts/replay` | Animated history of HCB (`/replay` is a short link) |
| `/org/<slug>` | One organization (redirects to `/private/<slug>` when transparency mode is off) |
| `/private/<slug>` | An organization with transparency mode off |
| `/user/<id>` | One person |
| `/txn/<id>` | One transaction |
| `/card/<id>` | One card |
| `/grant/<id>` | One card grant |
| `/status` | Crawl progress and health |
| `/mcp` | Human page in a browser, MCP server for AI tools |
| `/<any HCB id or slug>` | Redirects to the right page; unknown ones give a 404 |
| `/hcb/<id>`, `/grants/<id>/spending` | HCB-style links work when you swap the domain |
| `/graph`, `/charts/person` | Old addresses that redirect |
| `/feed.atom`, `/org/<slug>/feed.atom`, `/merchant/<name>/feed.atom` | Atom feeds, each accepting `?q=` |
| `/og/...` | Generated link-preview images |
| `/img?u=` | Image proxy |
| `/merchant-icons/<name>.svg` | Merchant logos |
| `/api/*` (`quick`, `suggest`, `values`, `parents`, `creators`, `faces`, `flow`, `person-transfers`, `replay`) | JSON endpoints the pages use |
| `/llms.txt` | Instructions for language models |
| `/robots.txt`, `/sitemap.xml`, `/opensearch.xml`, `/manifest.webmanifest`, `/healthz`, `/_app/version.json`, app icons | Machine and static files |

## 2. Pages

### Header and footer (every page)
- Logo, and a live tagline "N organizations · N transactions".
- Navigation: Browse, Feed, Rankings, Stats, Merchants, Charts (plus Home in the phone menu, where each entry has an icon).
- **Command palette** button.
- **Theme button** cycling system → light → dark.
- Hamburger menu on phones; Escape closes it.
- A loading bar appears only if a page takes more than 150 ms.
- "Skip to content" link.
- A **warning strip** when a scraper has paused itself: "Payment details / Card grant details may be out of date", linking to Status.
- Footer: not affiliated, merchant icon credit, links to MCP, Status, GitHub.
- Error pages (404 and others) keep the header and footer and link to Search and the feed.

### Front page
- Big search box. It is not focused on load, but typing anywhere on the page goes into it.
- Example searches: `robotics`, `type:donation amount:>500`; links to all organizations and every transaction.
- **Recent activity** table that fills exactly the height left in the window (3 to 12 rows), refreshes every 30 seconds while the tab is visible and focused, "Full feed" link.

### Search results (`/?q=`)
- Tabs per kind. Counts show only for plain-word searches, and the Activity tab never has one.
- For plain words: the top 4 matching organizations and users above page 1 of the transactions, with "See all N".
- A header card when the search is about one specific thing (an organization, person, card and so on).
- Typing `robotics in:orgs` jumps to that tab.
- Organizations with transparency mode off appear, marked as such.
- The page title and an Atom feed follow the query.

### Feed (`/feed`)
- Not indexed by search engines.
- 100 events per page, tabs by kind of event, "Older" / "Newest" that keep your scroll position.
- Activity history starts in May 2024.

### Organization (`/org/<slug>`)
Header: logo, category, country, "Created by", View on HCB, website, Atom feed link, description, the organization's public message (first paragraphs, "Show all").

Figures: Balance, Raised, Spent (only when Raised is at least the Balance), Incoming (only when not zero), HCB fee owed (only when not zero), Monthly donors.

Notices: funds frozen; demo account; public but not in HCB's directory; no longer public (data may be old); transactions not read yet.

A money-per-period chart (from 3 periods of data; weeks when there is under 12 months of history) whose bars open that period's transactions. A note appears when the chart's money in differs from HCB's "Raised" by at least $100 and 1%.

Tabs, shown only when they have content (a tab named in the address shows even if empty):

| Tab | Content |
| --- | --- |
| Transactions | full search inside this organization; `?at=<txn>` opens the right page and highlights that row |
| Charts | money flow diagram, card spending treemap by merchant, calendar heatmaps of transactions and money per day, year picker |
| Card grants | every grant |
| Cards | every card |
| Payments | ACH, checks, wires and so on, including rejected ones |
| Donors | anonymous row (all anonymous gifts together) pinned on top, then biggest givers first; open one for their newest 50 donations; "Monthly since ..." notes |
| Sponsors | invoiced sponsors with paid, open and void totals; open one for invoices |
| Members | the team, with HCB admin / auditor badges |
| Activity | the organization's event history |
| Sub-orgs | a tree of sub-organizations |
| Failed payments | canceled, rejected or returned payments that never reached the ledger |

Breadcrumbs include parent organizations.

### Private organization (`/private/<slug>`)
Built only from its transfers with public organizations: Received, Sent, Transfers, chart per period, partner table, transfer list (signs flipped). Kept out of search engines.

### Person (`/user/<id>`)
Photo, name, admin/auditor badge, Transactions and Spent. Tabs: Transactions, Charts, Cards, Card grants, Organizations (with "Creator" badge), Activity. **Not indexed by search engines** ("so nobody is found by name").

### Transaction (`/txn/<id>`)
- Amount, date (marked if pending), type. Not indexed by search engines.
- Notices: removed by HCB (with last seen and removed times); card grant canceled and where the money went back; HCB's pending duplicate; never settled (probably declined, not counted); seen only in the activity feed.
- Local currency amount, exact time in your time zone and where that time came from, status, organization with "Show in its transactions", user, donor, recipient (linked to organization, payee page or private page), the other side of a transfer, card grant, payment record, merchant with logo, category, tags, receipt count and "missing", comment count, IDs, **first seen and last seen**.
- Linked HCB records and activity tables.
- Links to the same thing on HCB.

### Card (`/card/<id>`) and card grant (`/grant/<id>`)
A shared spending page: spending per period and merchants. The card page has a transaction search and clickable chart bars; the grant page shows the grant's spending list instead. Both are not indexed.

### Merchant (`/merchant/<name>`)
Spent, Transactions, Organizations; all spellings grouped (or one exact spelling); monthly chart; daily calendar; top organizations; biggest transactions; list of raw names; full transaction search; Atom feed (works with Slack's `/feed`).

### Merchants (`/merchants`)
Top 100 by how many organizations use them (only merchants used by at least 2); search box; group spellings or show exact names; organizations, transactions, spent, last one.

### Payee (`/payee/<name>`)
Paid, payments, organizations; monthly and daily charts; top organizations; biggest payments; full list. Not indexed.

### Rankings (`/rankings`)
Top 50 by **donations and invoices**, **spending**, **transactions**, **balance** or **total raised**; filters for year (2018 onward, off for balance and total raised), category and country. Organizations only. Transfers between organizations are left out of donations and invoices and of spending; "total raised" is HCB's own figure and includes transfers in, and the transaction count includes transfers.

### Stats (`/stats`)
Header: money held, organizations, transactions since the first date, "Updated ... ago".

| Tab | Content |
| --- | --- |
| Money | site-wide money flow diagram; donations and invoices by type; spending by type; a by-year table with in/out bars. Flow names, type names and years link to the search behind them; the table amounts do not |
| Growth | new organizations, people spending (first time vs before), card grants, over time |
| Daily | calendar heatmaps of transactions and of money in and out, by year |
| Organizations | **world map**, biggest balances, by category, by country |
| Card grants | where grant money is (spent, returned, still on cards, unaccepted invites, frozen) and counts by status |

### Transfers chart (`/transfers`)
Force-directed network on a canvas: dots are organizations sized by money moved. Zoom, pan, Fit, Expand to full screen, hover name, click for partners with sent and received amounts (purple sent, green received), search for an organization or a person, "Moved the most" list. The selection lives in the URL. Honours reduced motion.

### People chart (`/charts/people`)
Network of organizations linked by people on both teams. Sliders: leave out people on more than N teams (default 12), only link with at least N people in common (default 2). Picking a person lights their organizations and opens a side panel with a "Worth a look" table (the money flow opens from its button or a `?flow` link): card transactions missing receipts, card grants to themselves, payments to a payee with their name, declined transactions, refunds.

### Card grant chart (`/charts/grants`)
Sankey: giving organization → spent / came back / still on cards → shops. 14 organizations and 16 shops normally. Click an organization to isolate it; Expand shows 30 and 30, Escape closes it; tables underneath.

### HCB replay (`/charts/replay`)
An animation of HCB over time in the style of Gource: organizations appear the day money first moves, moving dots are people spending. About a megabyte of data loaded after the page.

### Status (`/status`)
Totals; warnings when HCB's pages or API change shape; progress bars with ETAs for organizations crawled, activity history and records; **requests to HCB in the last 5 minutes against the limit**; server memory and uptime; job queue with running and retrying jobs; every scheduled task with last run, next run and result; the last 12 crawls; API format errors; at most 10 retrying jobs. Refreshes every 10 seconds, pauses when the tab is not focused. Not indexed.

## 3. Search syntax

One search box language, with a different set of filters for each of seven modes. One list of filter definitions drives both the "Search syntax" help table and the suggestions, and a test checks it against the parser.

### Modes

| Mode | `?mode=` | What it searches | Placeholder |
| --- | --- | --- | --- |
| Transactions (default) | none | ledger and activity feed rows | "Search every public HCB transaction" |
| Organizations | `orgs` | public organizations, plus private ones by name | "Search organizations by name or description" |
| Users | `users` | people (about individuals: Moneta will not build this) | "Search people by name" |
| Cards | `cards` | cards | "Search cards by name or owner" |
| Card grants | `grants` | card grants | "Search card grants by recipient, purpose or status" |
| Records | `records` | payments and invoices that never became a transaction | "Search payments and invoices that never became a transaction" |
| Activity | `activity` | HCB's activity events | "Search activity by person or organization" |

Switching with `in:` (front page search only):

- `in:orgs` inside a query switches mode: the server answers with a 303 redirect to that mode with `in:` removed. `robotics in:orgs` becomes the organization search for "robotics".
- Aliases: `transactions`, `transaction`, `txns`; `orgs`, `org`, `organizations`, `organization`; `users`, `user`, `people`; `cards`, `card`; `grants`, `grant`; `records`, `record`; `activity`, `activities`, `events`. Case does not matter.
- Only the first recognised `in:` counts. An unknown value (`in:nowhere`), a negated one or a quoted value stays as plain words.
- The redirect drops `sort`, `dir` and `page`. `in:transactions` with nothing else lands on the front page.
- Searches inside one page (organization, card and so on) do not offer `in:`; there it is just text.

### Common grammar

| Thing | Behaviour |
| --- | --- |
| Tokens | split on whitespace; a double-quoted run stays together, also after `key:` |
| Filter | `key:value`; the key is letters and hyphens and is case-insensitive (`ORG:hq`) |
| Negation | a leading `-` on a filter, or on a word (transaction mode only). A lone `-` is a word |
| Quotes | removed from the value and the text is trimmed. An unclosed quote takes the rest of the line. `""` is ignored |
| Unknown key | `note:hi` or `http://x.com` are ordinary words, no error |
| Empty value | `user:` gives "user: needs a value". `amount: 50` (with a space) does the same and `50` becomes a word |
| Bad value | the filter is dropped and an error is shown; the rest of the search still runs, so results get broader |
| Filter from another mode | error "<key>: only works when searching ..." listing the modes that take it |
| Case and wildcards | matching is case-insensitive; `%`, `_` and `\` are escaped, so they are literal characters |
| Operators | no `OR`, `AND`, brackets or wildcards. No relative dates (`yesterday` is an error) |

### Errors ("ignored filter" messages)

Shown in a warning box above the results, each as "<message>. This filter was ignored."

| Cause | Message |
| --- | --- |
| no value | `<key>: needs a value` |
| bad amount (transactions) | `amount:x isn't a valid amount (try amount:50, amount:>50 or amount:10..100)` |
| bad amount, balance, raised (other modes) | `<key>:x isn't a valid amount (try <key>:>1000 or <key>:10..100)` |
| bad count | `transactions:x isn't a number (try transactions:>100)` |
| bad date | `<key>:x isn't a date (use YYYY-MM-DD, YYYY-MM or YYYY)` |
| bad status text (transactions) | `status:x isn't a status (try status:returned)` |
| bad `is:` (transactions) | `is: takes` followed by the list; for an organization-only value, `is:frozen only works when searching organizations` |
| bad `has:` | `has: takes receipt, comments or tag` |
| value not in a fixed set | `<key>: takes a, b or c` (`grant-status:` in transaction mode lists all values with commas) |
| wrong mode | for example `balance: only works when searching organizations`, `kind: only works when searching activity` |

### Transaction mode: bare words

- Each word must match (AND). A word matches, as a partial string, the memo, person name, recipient, donor or organization name.
- A quoted phrase is one word to match. The first four fields are searched as one joined string, so a phrase can span two of them. The organization slug, tags and category are not searched by bare words.
- `-word` leaves out matches: `-pizza`, `-"grant to"`.

### Transaction mode: filters

| Filter | Matches | Example |
| --- | --- | --- |
| `memo:` | part of the memo (quoting does not make it exact) | `memo:"check to"` |
| `merchant:` | card charges only, by the cleaned merchant key, so any spelling matches. No partial matching | `merchant:jlcpcb` |
| `org:` | an `org_` ID; else an exact slug; only if no organization has that slug, part of the name | `org:hq` |
| `user:` | a `usr_` ID, or part of the name; in quotes, the whole name (about individuals: Moneta will not build this) | `user:"sam example"` |
| `to:` | payment recipient, or a card grant's recipient (matched through the grant's funding row); quotes mean whole name | `to:airtable` |
| `from:` | donor, sponsor or sending organization; quotes mean whole name (`from:"acme"` skips "Acme Labs") | `from:acme` |
| `sponsor:` | paid invoices by a sponsor: a `spr_` ID, or the exact name (always exact, trimmed, any case) | `sponsor:"acme corp"` |
| `type:` | exact transaction type; `unknown`, `none` or `other` mean no type. Any other word is accepted and may match nothing | `type:donation` |
| `status:` | HCB's status, exact; spaces and hyphens count as underscores (`status:"in transit"`). Any word is accepted | `status:returned` |
| `amount:` | absolute value in dollars (sign ignored) | `amount:>50` |
| `after:` | on or after the start of a day, month or year | `after:2026-11-01` |
| `before:` | on or before the end of a day, month or year (inclusive) | `before:2026` |
| `on:` | within a day, month or year | `on:2026-11` |
| `is:` | see below | `is:pending` |
| `has:` | `receipt`, `receipts`, `comment`, `comments`, `tag`, `tags` | `has:receipt` |
| `tag:` | part of a tag; in quotes, the whole tag. Tags come from HCB's CSV export (small organizations only) | `tag:food` |
| `category:` | exact category slug, or part of the category label (same source limit) | `category:"Bank fees"` |
| `card:` | transactions on one card, exact ID | `card:crd_abc123` |
| `grant:` | a card grant's swipes plus the rows that funded it and returned the rest; ID as in the HCB link | `grant:3AbCde` |
| `grant-status:` | swipes and funding rows of grants with that status (first word of HCB's status): `active`, `invited`, `returned`, `expired`, `converted`, `frozen`, `fraudulent` | `grant-status:active` |

Transaction types offered: `card_charge`, `donation`, `transfer`, `invoice`, `reimbursed_expense`, `card_grant`, `ach_transfer`, `check`, `check_deposit`, `wire_transfer`, `wise_transfer`, `paypal_transfer`, `hcb_fee`, `bank_account_transaction`.

Statuses offered: `pending`, `in_transit`, `submitted`, `failed`, `returned`, `refunded`, `reversed`, `voided`.

`is:` values:

| Value | Meaning |
| --- | --- |
| `pending`, `settled` | not yet settled, or settled |
| `income`, `expense` | amount above zero, or below zero |
| `anonymous` | anonymous donations |
| `recurring` | monthly donations (looked up on the donation record) |
| `missing-receipt` | HCB asks for a receipt and has none |
| `canceled` | both halves of a canceled card grant: the funding row and the return transfer |
| `feed` | rows seen only in HCB's activity feed (mostly card grant spending) |
| `grant-spending` | feed rows that belong to a card grant |
| `private` | transfers with organizations that have transparency mode off |
| `deleted` | rows HCB removed (hidden otherwise) |
| `never-settled` | card charges that never settled (hidden otherwise). The MCP help text defines this as still pending a month later and on no ledger or grant, mostly declines |

### Amounts

- Forms: `50` (exactly), `>50`, `>=50`, `<50`, `<=50`, `10..100` (inclusive), `100..`, `..5`.
- `>50` means 50.01 and up; `<10` means 9.99 and down.
- `$`, commas and spaces are stripped: `$1,234.5` works. At most 2 decimals; `.5` needs a leading digit.
- Rejected: negatives, `..` alone, a range with the low end above the high end.
- `balance:` also accepts negatives (`balance:<0`, `balance:-50..50`). `transactions:` takes whole numbers only, commas allowed.

### Dates

- `YYYY`, `YYYY-M` or `YYYY-MM`, `YYYY-M-D` or `YYYY-MM-DD`. Impossible dates (`2026-13`, `2026-02-30`) are errors; leap years are handled.
- Transaction search compares HCB's posting date, with no time zone conversion. A row with no date never matches a date filter, but is kept by a negated one.

### How filters combine (transaction mode)

- Repeating one of these matches any of the values: `org`, `user`, `type`, `status`, `to`, `from`, `tag`, `category`, `grant`, `grant-status`, `card`, `memo`, `merchant`, `sponsor`.
- Everything else, and different keys, must all match. So `on:2026-01 on:2026-02` or `is:income is:expense` find nothing.
- Each negated filter excludes on its own, and keeps rows that have nothing in that field.
- The help text under the box leaves `status`, `grant`, `grant-status` and `card` out of the "repeating matches any" list, although the code treats them that way.

Hidden by default in every transaction search:

- Rows HCB removed, unless the query has `is:deleted`.
- Card charges that never settled, unless it has `is:never-settled`.
- Activity feed copies of swipes that are already on a ledger (always hidden).

### Organizations mode

Words are joined into one phrase that must appear in the name, slug or description. There is no word negation (`-word` is searched literally).

| Filter | Values and matching | Example |
| --- | --- | --- |
| `is:` | `frozen` (funds frozen), `unlisted` (public but not in HCB's directory), `private` (transparency mode off), `demo` (hidden otherwise) | `is:frozen` |
| `category:` | `nonprofit`, `robotics_team`, `hack_club_hq`, `hackathon`, `hack_club`, `climate`, `none` or `unknown`; spaces and hyphens become underscores; values are not validated | `category:robotics_team` |
| `country:` | whole country name, any case; `none` | `country:"United States"` |
| `continent:` | `North America`, `Europe`, `Asia`, `Africa`, `Oceania`, `South America`, `none` | `continent:europe` |
| `parent:` | sub-organizations of one organization (ID, slug or name); `none` for ones that are not sub-organizations | `parent:ysws` |
| `creator:` | who made it, by name or `usr_` ID (about individuals: Moneta will not build this) | `creator:usr_abc123` |
| `balance:` | dollars, may be negative | `balance:>1000` |
| `raised:` | total raised in dollars | `raised:10000..` |
| `transactions:` | number of transactions | `transactions:<10` |

- Repeating `category`, `country`, `continent`, `parent` or `creator` matches any; `is`, `balance`, `raised` and `transactions` must all match.
- Stale organizations never show. Demo accounts show only with `is:demo`.
- Private organizations (known only by name from transfers) appear when the name matches, or all of them with `is:private`. Any other filter, or `-is:private`, removes them.
- Order: exact slug or name first, then name matches before description-only matches, then balance, transaction count, name.

### Users mode (about individuals: Moneta will not build this)

- Words match part of the full name. One filter: `org:` (on the team or has transactions there; repeat for any, `-org:` to exclude). Example: `sam org:hq`.
- An empty search lists everyone. A search made only of other or excluding filters (for example `-org:hq`, or an invalid filter) shows nobody, so filters cannot be used to list or rank everyone.
- Order: exact name, then transaction count, then name. Each row shows up to 3 organization names, transaction count and amount spent.

### Cards mode

- Words match part of the card name or owner name.
- `status:` `active`, `frozen`, `canceled`, `inactive`. Example: `status:frozen`.
- `type:` `virtual`, `physical`. Example: `type:physical`.
- Repeats match any. Newest issued first. Deleted cards and stale organizations are left out.

### Card grants mode

- Words match part of the recipient or purpose, or the whole text equals the grant's status word (`expired`).
- `status:` `active`, `invited`, `returned`, `expired`, `converted`, `frozen`, `fraudulent`. Example: `status:active` (repeats match any).
- `amount:` the amount granted. Example: `amount:<50`.
- Newest first.

### Records mode

- Every word must appear somewhere in: name, purpose, organization name or slug, person name, other organization name, type label or status. Quoted phrases are split into words here.

| Filter | Matching | Example |
| --- | --- | --- |
| `org:` | ID, exact slug, or part of the name | `org:hq` |
| `user:` | who sent it, name or ID; quotes mean whole name (about individuals: Moneta will not build this) | `user:usr_abc123` |
| `type:` | `ach_transfer`, `wire_transfer`, `wise_transfer`, `paypal_transfer`, `check`, `check_deposit`, `transfer`, `invoice`, `payment`, `reimbursed_expense` | `type:check` |
| `status:` | any word; case, spaces and underscores ignored. Suggested: `rejected`, `canceled`, `failed`, `returned`, `stopped`, `open`, `void` | `status:"pending void"` |
| `amount:` | absolute amount | `amount:>50` |
| `after:`, `before:`, `on:` | the UTC day it happened | `on:2026-11` |

- Repeating `org`, `user`, `type` or `status` matches any. A negated filter keeps records with nothing in that field.
- Newest first.
- The list excludes cards, donations, HCB fees, anything with a transaction, and statuses that mean the money went through (`deposited`, `settled`, `successful`, `sent`, `paid`).
- It merges API records with rows from HCB's payments page. A payments page row is dropped when a record of the same organization, kind and amount exists within 3 days.
- The whole list is held in server memory for 10 minutes; a stale copy is served while a new one loads.

### Activity mode

- Events have no text, so every word must match a person's name, an organization name (partial) or an exact organization slug.
- `org:` (ID, slug or name), `user:` (name or ID; quotes mean whole name; about individuals: Moneta will not build this), `after:`, `before:`, `on:` (event creation time).
- `kind:` what happened. Example: `kind:comments`.

| `kind:` | Label | Event key prefixes |
| --- | --- | --- |
| `card` | Card transactions | pending Stripe transactions |
| `money` | Money | donation, invoice, disbursement, ACH, wire, Wise, PayPal, check, check deposit |
| `reimbursements` | Reimbursements | reimbursement reports and expenses |
| `comments` | Comments | comment |
| `team` | Team invites | organizer position invite |
| `orgs` | New organizations | organization created |

- Repeating `org`, `user` or `kind` matches any. Newest first. Events of stale organizations are hidden.

### Sorting, paging and URL parameters

| Parameter | Where | Meaning |
| --- | --- | --- |
| `q` | all searches | the query |
| `mode` | `/` | `orgs`, `users`, `cards`, `grants`, `records`, `activity`; anything else means transactions |
| `sort` | transaction lists | `date` (default), `amount` (absolute value), `org`, `user`, `memo` |
| `dir` | transaction lists | `desc` (default) or `asc` |
| `page` | all | 50 rows a page, clamped to 1000 in transaction parameters; non-integers mean 1 |
| `at` | `/org/<slug>` | a transaction ID: opens the page of the list it is on and highlights it (ignored if `page` is set) |
| `exact` | `/merchant/<name>` | one spelling only (the full memo) instead of the cleaned merchant |

- Sorting happens by clicking column headers, with an arrow mark and `aria-sort`. The first click on a column sorts descending, the next ascending.
- Empty values sort last in both directions. Date ties are broken by event time, then ID; other sorts fall back to newest first.
- Defaults are left out of URLs. The bare `/` is the front page, so browsing everything is `/?mode=transactions`. Any other parameter on `/` also shows the list.
- Mode tabs keep the same `q`, so a filter the new mode lacks shows as an error there.
- Non-transaction modes have no sort options.

### What the results page adds

- Summary line: net in or out, count, total in and out. On private organization pages in and out are flipped to that organization's side.
- If feed rows are included, a note warns that grant money may be counted twice, with a "Hide them" link that adds `-is:feed`; when hidden, "Show them".
- Each applied filter is a removable chip ("not type: donation" for negated ones), plus "Clear".
- Side facets (Organization 8, Type 15, Status 12, User 8, Month 12): 5 shown with "N more"; clicking adds the filter. Status appears only once a type is picked. Month appears only when there is more than one month and the date filters span over 31 days or have no limit. On phones a "Filters" button opens them.
- A search with exactly one `grant:` or `card:` filter shows a header card about that grant or card.
- Plain words only (no filters, errors or negation): tabs get counts for every mode except Activity, and page 1 shows the top 4 organizations and users with "See all N".
- Empty results: "Search without filters", a tip about the syntax, or in other modes "Search transactions for" the same words.
- The totals and facets for browsing everything (no words, no filters, no page scope) are cached for 5 minutes, refreshed in the background.
- Clicked values are written quoted for names (`user`, `to`, `from`, `tag`) unless they are a `usr_` ID, so they match whole.

### Suggestions while typing

- Empty box or after a space: all filters of the mode with their hints.
- A partial key (`ty`, `-gr`): matching filter names. On the front page search, also up to 4 organizations, users, cards and grants (2 letters or more, and no `:` or quote in the box).
- Transaction mode live values for `type`, `status`, `category`, `org`, `user`, `tag`, `merchant`, `to`, `from`: taken from what the rest of the query and the current page find, most common first, with transaction counts. 8 shown. Values already picked are left out. Types and statuses match as words (`manual sub` finds the manual submission status).
- Merchant values used once are hidden when others are used more often (a one-off memo is usually a note). A user name shared by two people is filled as an ID.
- Fixed lists or example values for the other filters; name lookups for `creator:` and `parent:` (2 letters or more); name search as a fallback for `org:` and `user:`.
- `/api/values`: input capped (value 100, query 500, page path 300 characters), up to 30 values, 60 s server cache (up to about 2000 entries), `private, max-age=60`. It works for the front page, organization, user, card, merchant and private pages; other pages get 404.
- The client debounces 120 to 150 ms, cancels old requests, keeps up to 200 value answers, and narrows cached lists at once.
- Keys: Up and Down (with a "nothing picked" stop), Enter picks, Tab completes, Escape closes. It completes the word at the cursor, also mid-query. Cut-off text shows in a tooltip. Built as an ARIA combobox and listbox.
- A collapsible "Search syntax" table under the box lists each filter with an example, plus the negation and repeat rules.

### Other ways into search

- Keyboard: on pages with a main search box, typing anywhere types into it (adding a space first). `/` focuses the page's search box or opens the quick search. Ctrl+K or Cmd+K toggles the quick search.
- Browser search engine: OpenSearch description (cached 1 day); address bar suggestions return up to 8 organization names for 2 letters or more, prefix matches first, then by balance (cached 5 minutes).
- Quick search (`/api/quick`): 2 letters or more (cut at 100), 5 per kind, memo matches only from 3 letters, and "Open this HCB id" for a recognised ID or slug.
- The Atom feed `/feed.atom?q=` takes the same syntax (query cut at 500 characters): ledger rows only, dated within the last 14 days, 50 entries, ordered by when first seen. ETag with 304, cached 5 minutes.
- The front page publishes structured data so search engines can offer a site search box.

### Quirks not to copy

- `in:` looks its value up in a plain object and `sort=` is checked with the `in` operator, so built-in property names (`in:constructor`, `sort=toString`) pass the check. The effect at run time is unverified.
- Words behave differently per mode: AND of words (transactions, records, activity) against one whole phrase (organizations, users, cards, grants).

## 4. Formatting and behaviour libraries

### Money, numbers, dates and labels

- Money is stored in cents and shown as US dollars in `en-US` form. A signed version puts `+` on positive amounts; zero gets no sign.
- Chart labels use compact dollars with one decimal at most ($1.2M, $182K).
- Counts use `en-US` thousands separators.
- Posting dates show as "Nov 1, 2026", formatted in UTC so the day never shifts; no date shows as empty.
- Type labels: both card types read "card transaction"; "HCB fee", "ACH transfer", "PayPal transfer", "Wise transfer"; others have underscores replaced; none is "unknown".
- Category labels: "Hack Club HQ", "Hack Club", "Robotics team", "Hackathon", "Climate", "Nonprofit"; others have underscores replaced.
- Helpers build links to HCB's own transaction page (needs an HCB sign-in) and organization page, and to merchant and payee pages. Payee pages exist for ACH, check, wire, Wise and PayPal.
- Activity events have readable names ("Card transaction", "Invoice paid", "ACH transfer failed", "Reimbursement sent for review", "Organization created" and so on); an unknown key is turned into a sentence-case phrase.

### Status colours

| Tone | Statuses | Look |
| --- | --- | --- |
| bad | rejected, declined, failed, stopped, reversed, errored, fraudulent, canceled, returned | red |
| wait | pending, intended, pending void, pending approval, pending deposit, in transit, processing, awaiting recipient, submitted, manual submission required, open, approved, sent, issued, invited, frozen | amber |
| off | expired, released, inactive, refunded, void, voided, converted to reimbursement | plain, treated as ended |

- Exceptions, because these are normal endings: a canceled card, a returned card grant and a reversed card charge are "off", not "bad".
- In the status word itself, `active` is green and `frozen` blue.
- Transaction rows: pending rows get the waiting style; otherwise green for money in, red for money out.
- The same icon set (lucide) is used for each transaction type, activity group, search mode, page and filter key, so a thing looks the same everywhere; unknown types get a dashed circle.

### Time and time zones

- An inline script sets `tz` and `locale` cookies (1 year, `samesite=lax`) from the browser, so the server can render times in the viewer's zone. Both are validated (pattern plus the `Intl` API). On a first visit the times fill in on the client.
- Times render as `<time>` with an ISO `datetime`. Styles: time only, date and short time, or date only.
- In transaction tables the local day and time are shown only when the event time is within 36 hours of noon UTC on HCB's posting date; otherwise only HCB's date, so a transfer made days before it settled does not read wrong.
- All chart buckets and date filters work on UTC calendar days; weeks start on Monday, like Postgres.
- Hover card on any time: opens after 300 ms (at once when moving from another time), closes 100 ms after leaving, not for touch. It shows "how long ago", then the moment in UTC and in the local zone (one row if they are the same), with seconds. It ticks each second, sits below or above the time inside the window, and closes on scroll or resize. One card per page.

### Live-updating times and data

- "8s ago", "5m ago", "3h ago", "2d ago", rounded down and never negative; no value shows "never".
- Elapsed time is measured against the server's clock, so a wrong local clock does not matter.
- Each counter wakes only when its text will change. All counters due in the same second share one timer, so they change in the same frame.
- Live data refresh runs on an interval only while the tab is visible and focused, runs at once on return, never overlaps itself, and exposes a "paused" flag. Front page every 30 s; Status every 10 s (it says when it is paused).

### URL state

- Chart and view options are written into the address with history replace (no navigation, no new history entry), so a copied link opens the same view. Empty or false removes the parameter; true writes `1`.
- Number parameters are clamped to a range, with a fallback when absent or not a whole number.
- Used by: money flow switches, card grant chart, transfers chart (`org`, `u`, `big`), people chart (`teams`, default 12; `link`, 1 to 6, default 2) and time charts (written after 300 ms).

### Theme

- System, light or dark. The header button cycles through them and its label says which comes next.
- A saved choice is in `localStorage` (`theme`, removed for System) and on the `<html>` element; an inline script applies it before the first paint, so there is no flash.
- The browser's own toolbar colour (`theme-color`) follows the chosen theme (white or `#1b1e23`).
- Follows live system changes. Works when storage is blocked (the choice lasts for that page).
- Colours are CSS `light-dark()` pairs; canvas charts redraw when the theme changes.

### Progress bars

- Loading bar: appears along the top only when a navigation takes more than 150 ms.
- Status page speed and ETA are worked out in the browser from the values seen on each refresh: a 15 minute window (plus one sample before it), older or repeated timestamps ignored, change since the last sample shown.
- ETA states: measuring (less than 60 s of samples, or no total), done, stalled (no forward movement), or an estimate from the average speed over the window.
- Wording: "under a minute", "about 12m", "about 3h 20m" (up to 48 hours), "about 3 days".

### Keeping scroll position

- A pager remembers where it is on screen when clicked; after the new page renders, the window scrolls so the buttons are under the pointer again, even if row heights changed.
- Only for a plain left click (modified clicks are ignored) and only if the navigation finishes within 15 s. Links also tell SvelteKit not to jump to the top.
- Pager: First, Previous, Next, Last grey out instead of disappearing; the "Page N of M" text has a fixed minimum width; `rel="prev"` and `rel="next"` are set. The feed's Newest and Older links use the same hold.

### Server view hints and charts

- The width a chart had last time is saved in a `cw` cookie (100 to 4000 px), so the server draws the next page at the right size.
- Tooltips sit beside the pointer and flip left or up past the middle of their box, so they never cause scrollbars.
- Photos and logos for chart lists that only carry IDs are fetched lazily from `/api/faces`, each once; a failed request can be retried (photos of people: about individuals).
- External images from HCB storage, Gravatar and ui-avatars (https only) go through `/img?u=`, because HCB's signed links change every 5 minutes; the browser may keep them for a week.
- Merchant logos: the page data maps merchant keys to icon files served from `/merchant-icons/`.

### Month and time bucketing

Money charts on organization, merchant, payee and private pages:

- By month; if the history is under 12 months long, by week (Monday).
- Empty periods are filled with zeros. The chart runs to the current period, unless the last activity is more than 2 months old, then it ends there. Rows dated past the end are kept.
- Clicking a bar searches that period: `on:YYYY-MM`, or `after:` Monday `before:` Sunday.
- The balance line is worked backwards from today's balance (plus pending card charges, which the bars count). It is drawn only when the ledger adds up to the balance within $100 or 1% of the line's highest point, whichever is larger.
- Organization charts subtract repayments from money out instead of counting them as money in.

Time charts:

- Units: day, week, month, year, in UTC, gaps filled with zero.
- Days are summed into buckets; a bucket cut by the edge of the view still shows its whole sum. Counts that cannot be added (distinct people per week) can arrive already bucketed.
- Labels: "Mon, Mar 3, 2025", "Week of Mar 3, 2025", "March 2025", "2025".

### Merchant name cleanup

Turns a card memo into a merchant name, in this order:

1. Collapse spaces.
2. For rewritten memos ("Soldering iron from Amazon"), take the text after the last "from" and drop trailing context ("for ...", "in ...", "before", "after", "at", " - ..."). Trips ("from A to B", or with an arrow) are left alone.
3. Remove payment processor prefixes before a `*` (SQ, TST, PP, PAYPAL, IN, PY, PAYU, ALIPAY, LEMSQZY, PADDLE, 2CO and others), "BT =", and Shopify's "SP ".
4. Remove a store number (`#123` and everything after), trailing phone-like numbers (7 or more digits and hyphens) and trailing runs of 4 or more digits, then trailing `*`, `#`, `-`.
5. If nothing is left, keep the original memo.
6. Apply a fixed alias list, for example REV Robotics, FIRST, AndyMark, DigiKey, Amazon (with its country sites and services), Amazon Pay (kept separate), AWS, Google Cloud, YouTube, Steam, Uber and Uber Eats (separate), The Home Depot, Lowe's, Costco, Walmart, USPS and several food chains.

The grouping key ignores case, `www.`, web domain endings, spaces, dots, apostrophes, asterisks and hyphens.

### Markdown for organization messages

- Supports paragraphs (single line breaks kept), headings (shown as a bold line), bulleted and numbered lists with continuation lines (no nesting), bold, italics, inline code, links, bare http(s) URLs (trailing punctuation left out). Quote markers are stripped; horizontal rules just split blocks; images become links.
- Underscores inside words are left alone. Tables and fenced code blocks are not handled.
- Safety: all typed text is escaped and only tags made by the renderer are added, so no HTML from the writer gets through. Links are limited to `http`, `https` and `mailto` (others stay as text) and get `rel="nofollow ugc noopener"` and `target="_blank"`. Code spans are kept literal.
- Output is a list of blocks with text lengths (so the page can show the first ones and "Show all").
- A plain text version strips link syntax, heading marks, bold marks and backticks for meta descriptions (first 200 characters).

### Graph maths and layout

- From transfer edges, each organization gets total sent, total received and a partner list sorted by money moved either way.
- Dot radius is 2 px plus up to 22 px by the square root of its share of the largest total, so area grows with money and the biggest does not swamp the screen.
- Transfers chart layout (D3 force, drawn on canvas): link distance 18 px plus both radii; repulsion -28 up to 600 px; weak pull to the centre (0.04 on each axis); collision radius plus 1.5 px.
- Zoom 0.05x to 12x. The view keeps fitting the graph while it settles (fit is capped at 3x) until the user zooms or pans. With reduced motion, nothing is drawn until it has settled. Hover picks the nearest dot with a small margin.
- People chart layout: link distance 14 px plus radii, link strength rising with people in common (capped at 1), repulsion -24 up to 500 px, centre pull 0.05.

### Replay drawing (WebGL2)

- Dots, lines and text or photo sprites are drawn with instanced calls; the camera is applied on the GPU, so panning costs no CPU redraw. Edges are smoothed in the shaders.
- Labels and photos are painted once into a 2048 px texture atlas, which is cleared and refilled when full or when the pixel ratio changes.
- Returns nothing when there is no WebGL2 or only a slow software version, or when shaders fail; the replay then draws with the 2D canvas. Losing the WebGL context also switches to the 2D path.

### Shared server cache helper

- Slow results are kept for a set time; after that the old value is returned while a new one loads, so only the first caller waits. Nothing is recomputed until asked. A failed first load is tried again on the next call. At most 200 keys per cache, oldest dropped.

## 5. Keyboard shortcuts

### Anywhere on the site

| Key | What it does |
| --- | --- |
| Ctrl+K or Cmd+K | Opens or closes the command palette, even while typing in a field |
| `/` | Focuses the page's own search box and selects its text. On pages without one, opens the palette |
| Any printable key | On the front page, the main transaction search and the other `?mode=` searches, typing anywhere goes into the search box |
| Escape | Closes the phone menu |

- The palette button shows the shortcut as `Ctrl K`, or the Mac form on Mac, iPhone and iPad. It is also declared with `aria-keyshortcuts`.
- `/` and type-to-search do nothing while a modifier is held, while the palette is open, during IME composition, or when focus is in an input, textarea, select or editable element.
- Type-to-search ignores Space and `/`. If the box already holds text, a space is added first so the new word starts a new term.
- Searches inside one page (an organization, card, merchant and so on) do not take stray typing.

### Inside widgets

| Where | Keys |
| --- | --- |
| Command palette | Up and Down move and wrap around, Enter opens, Escape closes. The list scrolls to keep the choice visible |
| Search box suggestions | Up and Down move, with a "nothing picked" stop. Enter takes the picked one (with none picked, the form submits). Tab completes the picked or first suggestion if it fills text, not if it opens a page. Shift+Tab is left alone. Escape closes. Left, Right, Home and End recalculate suggestions for the new cursor position |
| Chart search box (network charts) | Up and Down move, Enter takes the picked or first match, Escape closes |
| Calendar heatmap | The chart is one Tab stop. Left and Right move a week, Up and Down a day, starting from the last day. Enter opens that day's search. Escape or leaving clears the tooltip |
| Expanded money flow, transfers chart, grant chart | Escape shrinks it |
| People chart | Escape closes the money panel first, then leaves full screen |
| Replay | Standard button and slider keys. Full screen uses the browser's own full screen, so its Escape applies |

## 6. Search box and suggestions

### The box

- It is a normal GET form with a Search button, so submitting works without the suggestion script. Sort order and other page parameters ride along as hidden fields.
- When a link changes the search (a facet, a pager, a filter chip), the box text follows.
- Placeholders change per mode, for example "Search every public HCB transaction" or "Search people by name". The front page's says "Organizations, people, memos, recipients".
- Built as an ARIA combobox with a listbox, grouped options and `aria-activedescendant`.

### What it suggests

Suggestions are about the word at the cursor, so a filter can be finished in the middle of a long query.

| State of the box | Suggestions |
| --- | --- |
| Empty, or ends in a space | Every filter for this mode, each with a one-line hint |
| Start of a filter name, such as `ty` or `-gr` | Matching filter names (a leading `-` is kept) |
| Plain words, 2+ characters, main search only | Names to jump to, up to 4 per group ("Go to", organizations, users, cards, card grants), then matching filters |
| A filter with a fixed or example value list | Values that start with what is typed (transaction types get icons) |
| `type:`, `status:`, `category:`, `org:`, `user:`, `tag:`, `merchant:`, `to:`, `from:` in transaction mode | Real values taken from what the rest of the search finds, each with its transaction count, up to 8 |
| `org:` or `user:` with no such value, or in other modes | Name matches from 2 characters (organizations with transparency off are left out of `org:`) |
| `parent:` | Organizations that have sub-organizations, with the sub-org count |
| `creator:` | People who made organizations, with how many. Inserts the ID when two share a name (about individuals: Moneta will not build this) |

- `type`, `status` and `category` values are fetched once, then narrowed in the browser while typing. Types and statuses match as words, so part of a multi-word status finds it. Values that start with the text come first.
- Answers are cached in the page (cleared past 200 entries). Value lookups wait 120 ms (0 if cached) and show cached results at once. Name lookups wait 150 ms. Older requests are aborted.
- In the transactions, records and activity modes, name suggestions are organizations and people. In other modes only that kind is suggested.
- Picking a name opens its page. Picking a filter writes it into the box, quotes values with spaces, adds a space after a finished value and places the cursor.
- A search inside one page offers no `in:` and no names to jump to, and its values come from that page's transactions.
- When the picked row's text is cut off, a floating tooltip shows it in full.

### Search syntax help

A closed "Search syntax" disclosure sits under each search box. It lists the plain-text meaning, an exact-phrase example (transactions), every filter with an example and hint, the `-` exclusion form, and which filters mean "any of" when repeated. On narrow screens the table stacks.

| Mode | Filters offered |
| --- | --- |
| Transactions | `in`, `memo`, `merchant`, `org`, `user`, `to`, `from`, `sponsor`, `type`, `status`, `amount`, `after`, `before`, `on`, `is`, `has`, `tag`, `category`, `card`, `grant`, `grant-status` |
| Organizations | `in`, `is`, `category`, `country`, `continent`, `parent`, `creator`, `balance`, `raised`, `transactions` |
| Users | `in`, `org` |
| Cards | `in`, `status`, `type` |
| Card grants | `in`, `status`, `amount` |
| Records | `in`, `org`, `user`, `type`, `status`, `amount`, `after`, `before`, `on` |
| Activity | `in`, `org`, `user`, `kind`, `after`, `before`, `on` |

`in:` accepts plurals and short names (`txns`, `people`, `events` and so on) and switches mode.

### Command palette

- A modal dialog titled "Quick search", with the placeholder "Organizations, people, cards, grants or an HCB id". Clicking outside closes it. Reopening keeps the last text, selected.
- Searches from 2 characters, after 150 ms, aborting the previous request. Up to 5 results per group.

| Group | Notes |
| --- | --- |
| Go to | Appears when the text is an HCB ID or slug that resolves and is not already listed |
| Organizations | Exact slug or name first, then by balance. Includes ones with transparency off |
| Users | Exact name first, then by number of organizations (about individuals: Moneta will not build this) |
| Cards, Card grants | Newest first. Card results carry owner names |
| Transactions | Memo matches, only from 3 characters |
| Search | "Transactions matching" the typed text |
| Pages | Search transactions, Browse, Feed, Transfers between orgs, Rankings, Stats, Status, filtered by what is typed (no Merchants or MCP entry) |

- Each result group ends with a "See all ..." row that the arrow keys also reach.
- Rows show a logo, photo or kind icon, the name, and a detail (balance, organization count, amount, date).
- Rows are real links, so open-in-new-tab works. The mouse moves the highlight.
- States: spinner "Searching…", and "No matches. Enter searches transactions."
- A hidden status line reads out "Searching" or the number of matches. A footer shows the key hints.

## 7. Result lists and tables

### Transaction list (every search)

- Columns: Date, Organization, Memo, User, Amount. The organization column is dropped on organization pages and the user column on user pages.
- Every header sorts. First click is descending, the next flips it. The active column shows an arrow and sets `aria-sort`. Defaults are left out of the address (`sort=date`, `dir=desc`). Sorting or filtering returns to page 1.
- Date shows your local day and time when the exact moment is within 36 hours of HCB's date. Otherwise only HCB's date, so slow transfers do not read wrong. Hovering a timed date opens the time card.
- Memo cell: type icon, link to the transaction, then one line of facts: removed from HCB, from the activity feed, canceled grant, type, monthly, pending, status, recipient, donor, tags, category, receipt count or "missing receipt", comment count. Status and category are links that add that filter.
- Amount: receipt icon if there is one, red icon if one is missing, then the signed amount.
- Row tint: green for money in, red for money out, amber for pending.
- `?at=<transaction>` outlines that row and scrolls it to the middle, again after charts above finish resizing.

### Above the list

- **Filter chips** for each applied filter ("not ..." for exclusions). Click one to remove it; "Clear" removes all.
- Ignored filters get a warning box: the error, then "This filter was ignored."
- **Summary line**: net in or out, number of transactions, money in, money out, over the whole result.
- **Double-count warning** when results include card transactions from the activity feed, with "Hide them" (adds `-is:feed`). If hidden, a "Show them" link.

### Facets

| Group | Shown when |
| --- | --- |
| Organization | not on an organization page |
| Type | always (if it has values) |
| Status | more than one status |
| User | not on a user page (about individuals: Moneta will not build this) |
| Month | more than one month, and the query's date range is over 31 days |

- Each value shows its count; hovering shows its net amount. Clicking adds the filter.
- 5 values show, then "N more" / "Fewer".
- A 200 px sidebar on wide screens. At 720 px and below it hides behind a "Filters" button.

### Empty states

- "No transactions match.", with "Search without filters", or advice to try fewer words and open the syntax help.
- Other modes: "No [things] match.", plus "Search transactions for ..." when the query is plain words.

### Other modes

Each starts with a result count and uses the same pager.

| Mode | Columns |
| --- | --- |
| Organizations | Name with logo and state icons, Category, Country, Transactions, Balance |
| Users | Name, Organizations ("and N more"), Transactions, Spent (about individuals: Moneta will not build this) |
| Cards | Card (name, type, status), Owner, Organization, Issued, Spent |
| Card grants | Grant (purpose, recipient, status), Organization, Created, Amount, Left |
| Records | Record table below |
| Activity | Feed table below |

### Other table types

| Table | Content and behaviour |
| --- | --- |
| Feed | Time (relative on the front page, date and time elsewhere), Event (icon, label linking to the transaction or organization, memo under it), Organization, User, Amount |
| Records | Date, Organization (optional), Record (icon, name, kind, purpose if different from the name, person, source organization, transaction link, record ID), Status, Amount without sign. Card rows link to the card |
| Payments | Date, Payment (name links to the payee page when there is a transaction; kind, "for ...", transaction link), Status, Amount |
| Card grants | Date, Organization (optional), Grant (purpose, recipient, link to HCB), Status, Amount, Left |
| Activity list | Not a table: one sentence per event with date and time, icon, label, "in" organization, "by" person, memo link |

- Status words are coloured: red failed, amber under way, green active, blue frozen, plain when finished. Rows are tinted to match (bad, waiting, or muted when over). A canceled card, returned grant or reversed card charge counts as "over", not "bad".

### Sub-organization tree

- Collapsible tree with columns Organization, Tags, Team, Balance, Raised, and "Sub-org balance" when nesting exists.
- Sorted in the browser; default balance, biggest first. Click a header to change or reverse; name starts A to Z. Siblings stay together.
- A line above totals balance and raised across all sub-orgs.
- A search box matches name, slug or tag, showing matches with their parents opened. "No sub-orgs match."

### Expandable tables on organization pages

- Donors: open a donor to list donations (date, monthly or refunded or pending, amount, transaction link). Notes such as "Monthly since ..." (a monthly donation in the last 35 days) or "Gave monthly, ... to ...". Anonymous donors are one row. "The newest N" note on long lists. (about individuals: Moneta will not build this)
- Sponsors: open one to list invoices, with "Search its paid invoices".
- The organization's public message is shown from a small safe Markdown subset (paragraphs, headings, lists, bold, italic, code, http and mailto links). All text is escaped. Past about 280 characters it is cut with "Show all" / "Show less".

### Pagination

- First, Previous, Next, Last, and "Page N of M". Buttons at the ends grey out instead of disappearing, and the middle label keeps a fixed width, so buttons never move.
- The page does not scroll to the top, and the pager is held at the same screen position even when the new rows are taller or shorter (not for new-tab clicks).
- `rel="next"` and `rel="prev"` are set. On phones only the arrows show; the words stay for screen readers.
- The feed uses "Newest" and "Older" with the same position holding.

### Rankings controls

Four dropdowns (Rank by, Year, Category, Country) submit on change; a "Show" button covers no-script use. Year is disabled for rankings that have no dates. On phones the Category and Country columns move under the name.

## 8. Charts

### Which chart is where

| Chart | Used on |
| --- | --- |
| Money per month or week | Organization, merchant, payee, private organization, card, card grant |
| Money flow (Sankey) | Organization charts tab, user charts tab, Stats money tab |
| Card spending treemap | Organization and user charts tabs |
| Calendar heatmap | Organization and user charts tabs, Stats daily tab, merchant, payee |
| Zoomable time bars | Stats growth tab |
| World map | Stats organizations tab |
| In/out bars inside a table | Stats by-year table (hidden at 720 px and below) |
| Transfers network, people network, grant money flow, replay | The four Charts pages, linked by tabs: Transfers, People, Grant money, Replay |

Charts drawn in SVG use a saved width (cookie `cw`) so the server renders them at the right size and nothing jumps on load.

### Money per month

- Top panel: balance line with shaded area and a $0 line. Bottom panel: money in going up, money out going down, on one shared scale. With no income, the out bars stand on the baseline.
- The monthly-donation part of income sits at the bottom of each "in" bar in a second shade.
- Short histories (under 12 months) are drawn by week. A history quiet for over 2 months ends at its last entry instead of today. The balance line is worked backwards from today's balance.
- Legend, year or month axis labels that avoid crowding, short money labels ($1.2k, $5.6M).
- Hover highlights the column and shows a tooltip with month or week, in, monthly donations, out and balance.
- Clicking a bar opens that period's transactions. On touch screens the first tap shows the values and the second opens.
- Labels change by page: "Spent", "Paid", "Received" / "Sent".
- Organization pages add a note when money in on the chart differs from "Raised" by at least $100 or 1% of it, whichever is larger.
- Screen readers get a table of every period with money. The bars are not reachable by keyboard.

### Calendar heatmap

- One square per day, Sunday at the top, weeks left to right, month names and Mon, Wed, Fri labels. Shows the last 53 weeks or one calendar year (year tabs: "Last 12 months" then each year, `?year=`).
- Squares are 12 to 20 px to fit the width; below that the year scrolls sideways.
- Two versions. **Count**: four shades split at the quartiles of busy days, so a few huge days do not wash out the rest. Above it: total and the busiest day. **Money**: green if more came in than went out, red if the reverse, darker for a bigger difference. Above it: total in and out.
- Legend, hover tooltip (count or net, date, in, out), click or Enter opens that day's search. Days with nothing do not open.
- Readable by keyboard (see shortcuts); the tooltip is a polite live region.

### Money flow diagram

- Money in on the left by kind, the organization (or person, or "Public organizations") in the middle, money out on the right by kind. Band width is the amount.
- At most 6 kinds a side. Kinds under 1.5% of that side (and untyped outgoing money) merge into "Other".
- For organizations and the whole site, a grey "Balance" band shows money in minus money out.
- **Simple / Detailed** switch. Detailed adds outer columns naming who the money came from and who got it (loaded on demand, "Loading names…" or "Couldn't load the names."). Each kind has its own leftover such as "Other merchants", "Other donors" or "Other payees". Naming individual donors and recipients is about individuals: Moneta will not build this.
- **Expand / Shrink** fills the window and locks page scroll; Escape shrinks.
- Both switches are kept in the address: `?flow=detailed` and `?big=1`.
- Names link to the matching search or page. A caption shows total in, the centre name and total out.
- Screen readers get a table of direction, kind, amount and transaction count (kinds only, not the detailed names).

### Shared Sankey behaviour

Used by the money flow, grant chart and person flow.

- Hovering a bar, band or name highlights the whole path upstream and downstream, dims everything else and shows a tooltip (amount, and where known the share and transaction count).
- Thin bands have a hit area at least 8 px tall and sit on top, so they can be hovered where they cross wide ones.
- Long names are cut with an ellipsis using real text measurement; each is followed by a short amount. Names have an outline in the background colour to stay readable over bands.
- Below a minimum width it scrolls sideways.
- Some bars can be clicked to isolate them (pointer only).

### Card spending treemap

- One box per merchant, area by money, biggest at top left. Merchant logo, name and amount appear only in boxes larger than 76 by 38 px.
- Hover brightens the box and shows amount, name, share of card spending and transaction count. Click opens that merchant's transactions.
- The long tail is not drawn: a line says "N other merchants add up to $X."
- Height 340 px, 260 px when narrow. Screen readers get a table; there is no keyboard access to the boxes.

### Zoomable time bars (growth)

Three charts: new organizations; people spending money, split into "First time" and "Spent before" (a total only); card grants.

| Control | Behaviour |
| --- | --- |
| Count / Dollars given | Switches what the card grant bars measure |
| Day / Week / Month / Year | Picks bar size. A size whose bars would be under 2 px is disabled ("Zoom in to see this"). Automatic size gives about 6 px per bar. A picked size is set aside while it would draw fewer than 3 bars |
| + / − / Reset zoom | Buttons |
| Mouse wheel | Zooms around the pointer, about 20% a notch. Sideways or Shift wheel pans. Once fully zoomed out, scrolling goes back to the page |
| Drag, pinch | Pan and zoom. Vertical swipes still scroll the page |
| Double-click | Reset |

- Closest zoom is 14 days.
- State is saved per chart in the address (`?orgs=`, `?people=`, `?grants=`) as metric, unit and date range, written 300 ms after changes settle.
- Tooltip (hover or tap): period label with "so far" for the current one, values, and a running total up to then.
- Hint under the first chart: "Scroll over a chart to zoom, drag to move through time, double-click to reset."
- Screen readers get a table of the visible periods.

### World map

- Countries shaded in fixed steps 1, 2 to 9, 10 to 99, 100+, with a legend. Places too small to draw get a dot.
- Hover shows organization count, country and money raised. Click opens the organization search for that country.
- Screen readers get a table of countries, organizations and money raised. Pointer only.

### Transfers network (`/transfers`)

- Header figures: money moved between organizations, organizations, transfers.
- Force layout on a canvas. Dot area grows with money moved. Faint lines come in three widths (under $10,000, under $1,000,000, above).
- Side panel, 300 px:
  - Search box: people from the server, then up to 5 organizations already in the network (names starting with the text first, then biggest). From 2 characters. Logos load as rows appear.
  - Nothing picked: "Moved the most", top 10.
  - Organization picked: link to it, total sent and got, partner count, top 25 partners with amounts, "and N more", "Clear".
  - Person picked: their transfers light up, with totals, up to 25 transfers, up to 12 teams and a link to the people chart (about individuals: Moneta will not build this).
- Chart: drag to pan, wheel or pinch to zoom (0.05x to 12x), hover for name and amount, click a dot to select and empty space to clear. Purple lines are money sent, green money received, with width by amount. The 12 biggest partners are named; with nothing picked, names appear once a dot is big enough on screen.
- "Fit" and "Expand" / "Close" buttons. The view fits itself while the layout settles ("Laying out…") until you move it. Picking from a list centres on it.
- Address: `?org=<slug>`, `?u=<person>`, `?big`. The page title and preview image follow the selection.
- Reduced motion: dots are not drawn while they move.
- Colours are read from the theme and redrawn when it changes. The canvas itself has no keyboard or screen reader access; the side lists are the accessible route.
- At 760 px and below the panel stacks above a chart 70% of the window tall.

### People network (`/charts/people`)

Organizations are linked when people are on both teams. Layout, zoom, Fit, Expand, mobile, theme and reduced motion behave like the transfers chart.

- Header figures: organizations linked, people on more than one team, links. Dot size is the number of shared members; line width is people in common (1, 2 to 3, 4+).
- Hover: "name · N shared of M".
- Nothing picked: "Most people shared", top 12.
- Organization picked: how many of its members are on other teams, up to 20 linked organizations, and up to 30 people linking it (the people list is about individuals: Moneta will not build this).
- Two sliders rebuild the network 200 ms after release: leave out people on more than N teams (2 to the largest, default 12), and require at least N people in common (1 to 6, default 2).
- Address: `?org`, `?u`, `?only`, `?flow`, `?big`, `?teams`, `?link` (defaults left out).
- Person view (about individuals: Moneta will not build this): their organizations light up and the view zooms to them; the panel lists teams with money out of each and a "Worth a look" table. A "Where it went" button opens a money flow over the network (organizations, top 10; how it moved; recipients, top 16), which can be narrowed to one organization and expanded. The page is not indexed.

### Grant money flow (`/charts/grants`)

- Header figures: total given and number of grants, spent, came back, still on cards.
- Three columns: giving organization, then Spent / Came back / Still on cards, then shops. Normal view: 14 organizations plus "All other orgs", 16 shops plus "Everywhere else". Expanded: 30 and 30.
- Click an organization's bar to see only its money (`?only=<slug>`), "Show every org" to undo. Expand (`?big`) and Escape.
- Legend explains the colours and that shop shares are scaled to each organization's grant spending.
- Below: "Orgs that gave the most" (grants, given, spent, came back, still on cards) and "Shops it was spent at" (transactions, spent). These double as the text version and stack at 860 px and below.

### Replay (`/charts/replay`)

- Page shows organization, people and transfer counts, then loads about a megabyte of data. "Loading the replay…" or "The replay didn't load. Try reloading the page." The data address carries the build version.

What is drawn (always on a dark stage):

- HCB in the middle, a branch per category, a sub-branch per country, and one dot per organization, appearing the first day money moves there. Branches push apart so clusters never overlap. The camera follows the whole tree.
- Dot size follows balance, on a damped scale.
- People as moving dots that fly to where they spend, with a beam, and fade after 21 days without spending. The 60 busiest show photos and the 6 busiest names (about individuals: Moneta will not build this).
- Transfers between organizations as purple sparks; organizations glow when money arrives.
- Captions for big moments next to the organizations concerned (about 7 seconds), and up to 3 HCB-wide news lines top right.
- Top left: current date, organizations and people on screen.

Controls:

| Control | Behaviour |
| --- | --- |
| Play / Pause | Play at the end restarts |
| Day slider | Scrub to any day |
| Ticks on the slider | One per moment or news item, with a tooltip. Click to jump to 10 days before it and play |
| Auto, 1×, 4×, 16× | 1× is 7 days a second, 4× 30, 16× 120. Auto (default) also uses 2×, 8× and 32×: fast through quiet times, slow through busy ones, slowing at once and speeding up only after a steady calm. The new speed flashes in the corner |
| Full screen | Browser full screen |
| Legend | Category colours, person, transfer spark |

- Starts playing from the beginning. With reduced motion it starts at the end, paused.
- Performance: 24 frames a second, WebGL2 with a plain canvas fallback (also if the GPU drops it), pixel density capped at 1.5, no redraw when nothing changes.
- No playback state in the address. For screen readers it is one labelled image, plus the news lines as a live region.

## 9. Shared interface pieces

### Page frame

- The header is not sticky. The footer is pushed to the bottom on short pages.
- The phone menu closes after navigating; the current section is marked with `aria-current`. Link icons show only in the phone menu. "Charts" stays lit on all four chart pages, "Merchants" on merchant pages.
- A thin loading bar appears if navigation takes over 150 ms.
- Page data is preloaded on hover, code when links come into view.
- The front page fits the window: recent activity shows only whole rows that fit, at least 3, recalculated on resize.

### Page header block

Breadcrumbs (also published as structured data), logo or round photo or merchant icon, title, optional badge, a line of facts, and a row of key figures that can be links.

### Tabs

Links with optional icon and count. On narrow screens they scroll sideways with a fade on the side that has more, and the current tab is kept in view. Bold text on the current tab does not shift widths.

### Names, logos and icons

- Organization logo as a rounded square, or its first letter. People's photos as circles. The picture never wraps onto a line alone.
- Merchant logos take the text colour, so they work in both themes.
- State icons after an organization name: lock (transparency mode off), snowflake (frozen), flask (demo), crossed eye (unlisted). Hover tooltip and screen reader label.
- One fixed icon per transaction type, activity group, search mode, page and filter.
- Badges such as "HCB admin", "HCB auditor", "Creator".
- HCB and Gravatar images go through the site's `/img` proxy so the browser can cache them.

### Times

- Rendered on the server in the viewer's time zone and language (cookies `tz`, `locale`), so there is no flash; filled in by the browser on a first visit.
- **Time card**: hovering a time for 300 ms shows how long ago, the UTC moment and your local moment (one row if you are on UTC). It ticks every second, flips above when there is no room, and closes on scroll or resize. Not shown for touch, and not reachable by keyboard.
- **"8s ago" counters** update themselves, use the server's clock so a wrong local clock does not matter, and change in step.

### Live refresh

Front page every 30 seconds and Status every 10. Pauses when the tab is hidden or unfocused and refreshes at once on return. Status says which state it is in.

### Status progress notes

"+N since last update, about 3h left", measured over 15 minutes of refreshes, needing at least 1 minute. Other states: measuring speed, no progress in the last few minutes, done. History survives a reload (`sessionStorage`). Bars have progressbar and meter roles.

### Feed link button

Clicking "Feed" copies the Atom address and shows "Link copied" for 2 seconds. If the clipboard is blocked it opens the feed in a new tab. Modified clicks behave as normal links.

### Link previews and search engines

Every page sets a title ending "· HCB Search", a description cut at a word near 200 characters, a canonical address or `noindex`, Open Graph tags and a large image card whose address changes each build. Selected parameters are kept in the shared address so previews show the chosen view.

### State kept in the address and the browser

| Where | Keys |
| --- | --- |
| Search | `q`, `mode`, `sort`, `dir`, `page`, `exact`, `at` |
| Tabs | `tab`, `year`, `page`, `kind`, `before` |
| Charts | `flow`, `big`, `org`, `u`, `only`, `teams`, `link`, `orgs`, `people`, `grants` |
| `localStorage` | `theme` |
| `sessionStorage` | Status page history |
| Cookies (1 year) | `tz`, `locale`, `cw` |

Chart state replaces the address without adding history entries.

## 10. Theme, responsive layout and accessibility

### Theme

- One button cycles System, Light, Dark. Its icon (monitor, sun, moon) and label name the current and next theme.
- The choice is stored in the browser and applied before first paint, so there is no flash. System mode follows live changes.
- The browser's own toolbar colour follows the choice.
- All colours are tokens with a light and a dark value: text, muted, borders, surfaces, lavender accent (deep purple for links on light), green, red, amber, ice blue, warning box, row tints, chart colours and a 5-step heat ramp.
- System fonts, 15 px base, 1160 px content width, space reserved for the scrollbar so pages do not jump.
- Installable as a web app (manifest, standalone display, maskable icon).

### Responsive layout

| Width | Changes |
| --- | --- |
| 1220 px and below | Header counts tagline hidden |
| 860 px and below | Grant chart tables stack |
| 760 px and below | Network charts stack, chart 70% of window height |
| 720 px and below | Palette button becomes an icon; transaction and feed tables become two-line cards keeping their tints; facets behind a button; syntax help, Status meters, MCP tool table and transaction detail list stack; Stats year bars hidden |
| 600 px and below | Navigation becomes a menu under the header (needs script); palette button fills the header again; pager shows arrows only; Rankings drops two columns; replay slider gets its own row |

Wide tables and charts scroll sideways inside their own box.

### Print

Forces light colours and 11 pt text; hides navigation, buttons, search forms, facets, pager, closed disclosures and the warning strip; removes width limits; keeps rows and list items from splitting across pages.

### Reduced motion

All animations and transitions are cut to almost nothing; the loading bar is static; networks are drawn once settled; the replay starts paused at the end.

### Accessibility

- "Skip to content" link, visible focus ring everywhere, current page and tab marked.
- Search result pages have a hidden heading so heading navigation works.
- Live regions announce palette match counts, copied feed link, calendar values and replay news.
- Data tables hidden on screen back the month chart, time bars, money flow, treemap and world map. The calendar has keyboard reading instead.
- Links inside sentences are underlined, and states are written in words as well as colour.
- Forced-colours mode: the palette choice gets an outline, and chart legend swatches keep their colours.

Gaps seen in the code (worth doing better):

- Month chart bars, treemap boxes, map countries, Sankey isolate-clicks and network canvases cannot be used with a keyboard.
- The time card is hover only.
- The replay has no text version of its data.

## 11. MCP server

A read-only MCP server at `/mcp`, over the same database and mostly the same query functions as the pages. No sign-in, no API key.

### Transport and setup

- Server name `hcb-search`, title "HCB Search", version `1.0.0`. Built on `@modelcontextprotocol/server` 2.4.0.
- Stateless: every request builds a fresh server. Nothing is kept between calls.
- Streamable HTTP with plain JSON responses (`responseMode: 'json'`), no event stream.
- Request body limit: 64 KiB.
- The route passes `GET`, `POST` and `DELETE` to the MCP handler. A browser asking for HTML at `/mcp` gets a human page instead: the address (with the right origin), a one-line terminal command for adding it over HTTP, how to add it as a remote connector in other apps, and a table of all tools.
- The route code sets no CORS headers and no per-client rate limit.
- Links in answers start with the `ORIGIN` env var, or else the origin of the request.
- Capabilities: tools and resources, neither changes at run time.
- One resource, `hcbsearch://search-syntax` (title "Search syntax", plain text): the search filter reference. The same text is in the `search_transactions` description and in `/llms.txt`.
- The tool count is worked out by registering all tools into a stand-in, and shown on the MCP preview image. It is 31.
- `/llms.txt` points language models to the MCP server first, and says which tool to start with.

### Limits and errors

- At most 3 tool calls run at once. Up to 30 more wait in a queue. Beyond that the call fails with a "too many requests, try again in a minute" message. The limit is per server process, shared by all clients.
- No per-call time limit in the code.
- All tools are annotated `readOnlyHint: true`, `openWorldHint: false`.
- Inputs are validated with Zod schemas.
- A result is one text block holding a JSON string.
- Expected failures (no match, bad date, bad cursor) come back as `isError` with a message that says what to try next, often naming another tool. Unexpected errors are logged on the server and the model gets only a generic "something went wrong, try again or narrow the request".

### Result shape

- Money is converted from cents to dollars (2 decimals). Field names end in `_usd`.
- Empty fields (null, false, empty string, empty list) are dropped from most rows. Zeros are kept.
- Most answers and rows carry a `url` to the page on the site, for citing.
- Dates are `YYYY-MM-DD` where a day is enough.

### Instructions sent to the model

Server instructions, in summary:

- The data is public financial data of organizations on HCB, from its public transparency pages. Only organizations with transparency mode on are included. A "private" organization is one with it off, and only its transfers with public organizations are known.
- Money is in US dollars. Negative means money left the organization. Organizations are named by their slug.
- Balances and totals are HCB's own figures, updated within a minute of new activity and hourly otherwise. The model is told to present them as HCB's numbers without calling the data a copy or adding freshness caveats. It should mention check times only if asked, or if `balance_checked_at` is more than a day old.
- Start with `search` when unsure what kind of thing is meant.
- Use the `url` fields to cite.

Note: `/llms.txt` says something different, that the data can be a day or two behind HCB.

Warnings written into tool descriptions:

- `search_orgs` lists only organizations that are public now. If no name matches exactly, try `get_org` before answering. Never pass off a similarly named organization as the one asked about.
- `get_org`: if the result says `no_longer_public`, the figures are an old copy from `balance_checked_at`. Say both.
- `get_private_org` only takes a `private_slug` from `search` or `search_orgs`, never a guessed name or HCB slug.
- `org_cashflow`: the chart balance counts pending card charges, so its last value can be lower than `get_org`'s.
- `money_flow` and `compare_orgs`: a transfer shows on two ledgers and is counted once. For money moved through a group, use `in_from_outside_usd`.
- `list_tags`: tags are each organization's own labels. Categories come from HCB's CSV export, which covers only smaller organizations.
- `leaderboard`: organizations only, never people.
- `get_card_grant`: spent is known only once the grant's spending page has been read.

### Shared input rules

- An organization argument (`org`, string 1 to 300 characters) accepts a slug, `org_` ID, HCB link, link to an org page here, or exact name (case ignored). When several organizations share a name, public ones come before stale ones, then the biggest balance.
- A date argument (string, up to 10 characters) is a year, month or day. A start date takes the first day of the period and an end date the last.

### Finding tools

**`search`**: everything at once. Also recognizes an HCB ID or link.

| Argument | Type | Default | Limits |
| --- | --- | --- | --- |
| `query` | string | required | 2 to 200 characters |

Returns: `match` (kind and link, only when the query looks like a single ID or URL), organizations (total and top 5, private ones marked), people (total and top 5), top 5 merchants, counts of matching card grants and cards, and transactions (total, 10 newest, query errors, a pointer to `search_transactions`). People results are (about individuals: Moneta will not build this).

**`search_transactions`**: transactions in the site's search syntax, with totals.

| Argument | Type | Default | Limits |
| --- | --- | --- | --- |
| `query` | string | empty | up to 500 characters |
| `sort` | `date`, `amount`, `org`, `memo` | `date` | |
| `direction` | `desc`, `asc` | `desc` | |
| `page` | integer | 1 | 1 to 1000 |
| `page_size` | integer | 20 | 1 to 50 |

Returns: the query, query errors, `total`, `net_usd`, `in_usd`, `out_usd`, page and page count, rows, `by_org` (top 8), `by_type` (top 15), `by_month` (latest 12), and a link to the same search. A row has id, date, amount, memo, type, status, org, person and user id, `to`, `from`, tags, category, pending, receipt count, comment count, recurring, canceled grant, removed by HCB, feed only, url. Person fields: Moneta would drop them.

**`search_orgs`**: organizations by name, slug or description, or by filters.

| Argument | Type | Default | Limits |
| --- | --- | --- | --- |
| `query` | string (words plus org filters) | empty | up to 200 characters |
| `category` | string | none | up to 60 |
| `country` | string (country name) | none | up to 60 |
| `frozen` | boolean | none | true only frozen, false without |
| `listed` | boolean | none | false for public but not in HCB's directory |
| `sort` | `balance`, `raised`, `recent_activity`, `transactions`, `name` | `balance` | |
| `page` | integer | 1 | 1 to 200 |
| `page_size` | integer | 20 | 1 to 50 |

Returns: total, pages, rows (slug, name, category, country, balance, total raised, transaction count, last activity, frozen, unlisted, url), and query errors.

- With a query, exact slug or name comes first, then name matches, then the chosen sort.
- Demo accounts are left out unless asked for.
- Private organizations come back in a separate list with a note: the top 5 by name on page 1, or paged with a total when the query asks for private ones only. Any other filter removes them.
- `went_private` is added when the query is exactly the name or slug of an organization that has since gone private and no public one has it.

**`search_users`** (about individuals: Moneta will not build this): people by name with their organizations, transaction count and spending, busiest first. Arguments: `name` (string, default empty, up to 100; empty lists everyone), `org` (optional), `page` (1 to 400, default 1). 25 per page.

**`search_cards`**: cards by name or owner, newest first, with amount spent; includes card grant cards. Arguments: `query` (up to 200, takes card status and type filters), `page` (1 to 1000). 25 per page. Searching by owner is (about individuals: Moneta will not build this).

**`search_card_grants`**: card grants by recipient or purpose, newest first. Arguments: `query` (up to 200, takes status and amount filters), `page` (1 to 1000). 25 per page. Searching by recipient is (about individuals: Moneta will not build this).

**`search_merchants`**: merchants by how many organizations shop there.

| Argument | Type | Default | Limits |
| --- | --- | --- | --- |
| `query` | string | empty | up to 100 |
| `exact` | boolean | false | each exact spelling as its own row |
| `limit` | integer | 20 | 1 to 100 |

Returns rows of name, swipes, spent, organizations, last swipe, url.

**`resolve`**: `id_or_link` (string, 1 to 500). Says what an HCB ID, HCB link or site link is (organization, person, transaction, card grant, card, private organization, page) and gives its id and page. It checks that the thing exists. If nothing matches, it says it may be on a private organization or too new.

### One organization

| Tool | Arguments (default, maximum) | Returns |
| --- | --- | --- |
| `get_org` | `org` | id, slug, name, links (here and HCB), category, country, website, description, the organization's own message (Markdown), balance, total raised, incoming (if not zero), fee owed (if above zero), frozen, created date, no longer public, when balance, ledger and records were last checked, transaction count, team size, named donor count, whether anonymous donors exist, monthly donors, sponsor, card grant and payment counts, parent, sub-organization total and the first 50 with the parent's tags |
| `org_cashflow` | `org`, `periods` (24, 1 to 240) | unit (month or week), all-time in, out and first period, whether a balance is known, and per period: in, out, monthly donations, end balance |
| `org_breakdown` | `org`, `merchants` (24, 1 to 100), `per_day` (false) | money in and out by kind, card spending per merchant (card grant swipes included), count and sum of the other merchants, optionally transactions and in/out per day for about the last year, link to the Charts tab |
| `org_donors` (about individuals: Moneta will not build this) | `org`, `limit` (25, 1 to 100) | named donor count, monthly donor count, donors biggest first with donation count, total, monthly-giving dates, last donation. All anonymous donations are one row, listed first. Refunds do not count |
| `org_sponsors` | `org`, `limit` (25, 1 to 100) | sponsor total, sponsors with invoice count, paid, open, void, last invoice and a transaction search link; invoice total and the newest invoices |
| `org_grants` | `org`, `status` (`active`, `invited`, `returned`, `expired`, `converted`, `frozen`, `fraudulent`), `limit` (25, 1 to 200) | total, matching count, rows with purpose, recipient, status, amount, balance, date. The status filter only looks at the newest 200 grants. Recipients are individuals |
| `org_cards` | `org`, `limit` (50, 1 to 200) | cards newest first with type, status, holder, issue date, and a `more` flag. Grant cards are left out |
| `org_payments` | `org`, `limit` (25, 1 to 200) | total, payments (ACH, check, wire and so on) with payee, purpose, status, amount, date, transaction, and records that never reached the ledger. Payees can be individuals |
| `org_members` (about individuals: Moneta will not build this) | `org` | the whole team, with an HCB staff flag. No limit |
| `org_activity` | `org`, `limit` (30, 1 to 100) | newest events with label, person, transaction and memo |

### Across organizations

**`money_flow`**: HCB transfers between public organizations. Arguments: `org` (optional), `other_org` (optional, needs `org`, must differ), `limit` (20, 1 to 100).

- No `org`: number of pairs, total moved, transfer count, and the biggest one-way pairs.
- One `org`: received total, senders biggest first, sent total, recipients biggest first, and how many there are each way.
- Two: sent and received totals and counts, plus the transfers themselves newest first, one row per transfer.

**`compare_orgs`**: `orgs` (array of 2 to 25). Duplicates are merged.

- `combined`: organization count, ledger transaction count, `in_from_outside_usd`, `out_to_outside_usd`, `moved_between_them_usd`, `balance_now_usd`.
- Per organization: the `get_org` header without the description, transaction count, and money in and out per year.
- The description suggests using it for all the organizations one person is on (about individuals: Moneta will not build this).

**`leaderboard`**:

| Argument | Type | Default | Limits |
| --- | --- | --- | --- |
| `by` | `donations_and_invoices`, `spent`, `transactions`, `balance`, `total_raised` | required | |
| `after`, `before` | date | none | ignored for `balance` and `total_raised` |
| `category`, `country` | string | none | up to 60 each |
| `limit` | integer | 10 | 1 to 50 |

Returns ranked rows with slug, name, category, country and the value.

**`merchant`**: `name` (1 to 200), `exact` (false), `periods` (24, 1 to 120). Returns name, swipes, spent, organization count, first swipe, top 12 organizations, 12 biggest card charges (with the person's name when known), spending per month or week, and up to 10 spellings. An unknown name points to `search_merchants`.

**`list_tags`**: `org` (optional), `limit` (50, 1 to 200). Tags and categories most used first, each with a transaction count, an organization count (site-wide only) and a link to the matching search.

**`stats`**: `per_day` (false). Returns organization count, total balance, ledger transaction count, first transaction date, money in and out by kind, per-year figures (money in, money out, donations and invoices, spending, transactions), 10 biggest balances, organizations and balance per category, organizations and total raised per country, card grants by status (count, given, returned, unspent), optional daily figures, and `worked_out_at`.

**`feed`**: `kind` (`card`, `money`, `reimbursements`, `comments`, `team`, `orgs`; optional), `before` (cursor, up to 100), `limit` (30, 1 to 100). Newest events first with time, label, org, person, transaction, memo, amount, url, and `next_cursor`. The cursor is time plus activity ID; a made-up one is rejected.

**`data_freshness`**: no arguments. Returns public organization count, how many have had their ledger read, ledger transaction count, median hours since balance read and since ledger read, oldest ledger read, newest activity seen, and the current time.

### Single things

- **`get_transaction`**: `id` (must be `txn_...`; otherwise it says to use `resolve`). Returns the row's fields, organization, person, recipient or donor ("Anonymous" when so), counterparty or private organization, the other side of a transfer, card, merchant, local currency amount, tags, category, receipt count and missing flag, comment count, occurred and first seen times, removal time, feed-only flag, the linked card grant (with funding and return transactions), the payment, HCB records, activity, and links here and on HCB.
- **`get_card_grant`**: `id` (1 to 80), `limit` (50, 1 to 1000 spending rows). Returns organization, recipient, purpose, status, given, spent, came back, left, card, funding and return transactions, spending per month or week (last 24 periods), top merchants, number of spending rows and the rows (time, kind, memo, amount, status, receipts, comments, transaction). It names one recipient (about individuals: Moneta will not build this).
- **`get_card`**: `id` (`crd_...`), `limit` (10, 1 to 50 newest transactions). Returns name, type, status, holder, organization, issue date, spent, grant link, spending per month or week, top merchants, transaction count and newest transactions. A card that has transactions but was never listed gets a hint to search by card. It names one holder (about individuals: Moneta will not build this).
- **`get_private_org`**: `slug` (1 to 200; a `/private/` path is also accepted). Returns name, transfer count, received, sent, first and last transfer, per period in/out (last 24), and up to 20 public partners.
- **`get_user`** (about individuals: Moneta will not build this): `id` (`usr_...`). One person's organizations, organizations they created, transaction count, spending, up to 10 cards, 10 card grants, 10 transactions and 10 activity events, and an HCB staff flag.

## 12. How figures are computed

### Two sources of numbers

- **HCB's own figures**, stored as HCB reports them: balance, total raised, incoming balance, fee owed. Refreshed from the organization list and from the organization data carried inside each activity event.
- **Sums over stored transaction rows**, in integer cents. Everything else.
- The organization header's "Spent" is total raised minus balance. It is shown only when raised is at least the balance.

### Row kinds and flags

| Flag | Meaning | How it is set |
| --- | --- | --- |
| `source = 'ledger'` | On an organization's own ledger | From HCB's transaction API |
| `source = 'feed'` | Seen only in the activity feed, mostly card grant spending | Built from card events that no ledger lists; $0 events are skipped. Becomes a ledger row if it later appears on a ledger |
| `ledger_dup` | Feed copy of a swipe already on the ledger | Feed row with a known card: the same card appears on that organization's ledger. No card: same organization, person and amount within 5 days. Rows matched to a card grant's spending page are never duplicates |
| `never_settled` | Feed card charge that never went through | HCB says declined; or still pending after 30 days and either the grant's spending list (read at least 7 days after the charge) lacks it, or the card has nothing on the ledger (also read at least 7 days after). Recomputed each run, so a late match clears it |
| `deleted_at` | HCB no longer lists the row | Marked only after a complete ledger read whose row count matches HCB's total. A returning row is unmarked |
| `pending` | Not settled yet | HCB's flag. Pending rows count in sums everywhere |
| org `stale` | Organization is no longer public on HCB | Data is kept |
| org `demo_mode` | Demo account | Left out of some figures only |

### Which rows each figure counts

"Default rows" below means: not removed, not a duplicate, not never-settled.

| Figure | Rows | Organizations |
| --- | --- | --- |
| Search totals and breakdowns | default rows, ledger and feed | all, including stale and demo |
| Header tagline transaction count | default rows, ledger and feed | all |
| Organization transaction count | default rows, ledger and feed | that one |
| Organization monthly chart, `org_cashflow` | ledger, not removed, with a date | that one |
| Organization money in/out by kind (money flow) | default rows, ledger only | that one |
| Organization daily calendar | default rows, ledger and feed | that one |
| Organization and site merchant spending | default rows, card charges, ledger and feed | merchant pages include stale and demo |
| Payee totals | default rows, outgoing payments only | all |
| Card and person spending | default rows, ledger and feed | all |
| Rankings (dated kinds) | ledger, not removed | not stale, not demo |
| Stats transaction count, per-year counts | ledger, not removed | not stale |
| Stats daily calendar | default rows, ledger only | all, including stale and demo |
| Site money in/out | default rows, ledger only | not stale, not demo, not `hcb-sweeps`, no paired transfers |
| Transfers between organizations | ledger, not removed, type `transfer` | both sides known, not the same organization |

Search rules for hidden rows:

- Removed rows show only with `is:deleted`.
- Never-settled rows show only with `is:never-settled`.
- Duplicate feed rows can never be searched.

### How double counting is avoided

- **Card grants**: the organization's ledger counts the grant once, when it is funded. The swipes on the grant card exist only in the feed. Organization-level money figures use ledger rows only, so the money is not counted twice. Figures about merchants, cards and people add the feed swipes, and do not include the funding row as card spending.
- **Feed copies**: hidden by `ledger_dup`.
- **Transfers**: each one can appear on both ledgers. For each direction between two organizations, the sender-side total and the receiver-side total are worked out and the larger one is taken, for both amount and count. This still works when only one side was read.
- **Site-wide money in and out**: transfers between two public organizations are left out, and so is the HCB Sweeps organization (HCB moving money between its own bank accounts). The stated aim is that in minus out comes close to what organizations hold. Transfers to organizations that cannot be paired still count.
- **Donations and spending breakdowns**: bank account rows and transfers are left out.
- **Group totals (`compare_orgs`)**: transfers inside the group are removed from in and out, and reported once as the larger of the two sides.
- **Not done in search**: search totals are a plain sum of the matched rows. A search over everything counts both a grant's funding row and its swipes as money out, and both sides of a transfer.

### Income, donations and spending types

| Set | Types |
| --- | --- |
| Donations and invoices ("raised" in rankings and per year) | `donation`, `invoice` |
| Spending | `card_charge`, `reimbursed_expense`, `ach_transfer`, `card_grant`, `check`, `wire_transfer`, `wise_transfer`, `paypal_transfer`, `hcb_fee` |

- Sums are signed, so card refunds reduce spending.
- `card_force_capture` is not in the spending set (rankings and per-year spending skip it), though the money flow chart folds it into card charges.
- Money flow charts split every nonzero row into in or out by sign, then by type. Missing type becomes "other". For one person, feed grant spending is shown as its own kind, `grant_card`.

### Money per period for one organization

- Per month; per week (Monday start) when there are fewer than 12 months of history.
- Empty periods are filled with zeros. The chart runs to the current period, unless nothing has happened for more than 2 months, when it ends at the last activity.
- Positive rows in category `repayment` are taken off money out instead of counting as income. If repayments exceed that period's spending, the rest shows as money in.
- Monthly donations: positive donation rows whose donation record is marked recurring.
- **Balance line**: worked backwards from today's HCB balance plus pending card charges (HCB's balance leaves those out, the bars count them). It is drawn only if the ledger sum matches that balance within $100 or 1% of the line's highest value, whichever is larger.
- The organization page notes the difference between money in on the chart and HCB's "Raised" when it is at least $100 and 1% of Raised.

### Card grants

- Given: the grant amount. Left: the card balance. Came back: the negative "Card grant" rows on the grant's spending page (cancel, expiry, early return). Spent: given minus back minus left.
- A single grant's "spent" is shown only once its spending page was read.
- A single grant's merchants and monthly spending come from that spending page, not from swipes, because swipes can include charges that never settled. $0 rows (declined, reversed, released) are left out. Periods that refunds push below zero show as zero.
- The grant money chart: the 30 biggest granting organizations plus "All other orgs", and the top 30 merchants plus everywhere else. Each organization's itemized merchant split is scaled to match its computed spending, because itemized rows and balances differ by about 1%. With no itemized rows, it all goes to "everywhere else".
- HCB files grant top-ups as plain transfers. Only the per-person money view reclassifies them as grant money.

### Merchants

HCB has no merchant field, so the card charge memo is the merchant name. Each card charge gets a cleaned `merchant` and a grouping `merchant_key`.

Cleaning steps:

1. Collapse spaces.
2. For rewritten memos ending "... from X", take X (dropping trailing "for/in/before/after/at ..." or " - ..." text). Trip memos ("from A to B") are left alone.
3. Remove payment processor prefixes such as `SQ *`, `TST*`, `PAYPAL *`, `BT=`, and Shopify's `SP `.
4. Remove store numbers (`#0144`), long trailing numbers and trailing punctuation.
5. Map known variants to one name through a hand-written alias list of 35 merchants (Amazon, Uber, AWS, DigiKey, Costco and so on).

The key is the name in lower case without `www.`, a domain ending, spaces or punctuation.

- The shown name is the most common one in the group.
- Lists only include a name once at least 2 organizations have used it, because many one-off memos are notes, not shops. A merchant page still works with one.
- Lists are ordered by organization count, then swipes.
- A search returns the whole merchant when any of its spellings matches.
- Exact mode groups by the memo itself, ignoring case.
- A transaction page links a merchant only if it passes the 2-organization test.
- Merchant logos: matched by key to icon records; only merchants with card charges are sent to pages.

### Payees

- ACH, check, wire, Wise and PayPal payments with a negative amount.
- Grouped by recipient name ignoring case only. No cleaning, so spellings stay separate.
- Payees can be individuals (about individuals: Moneta will not build this for people).

### Rankings

- `balance` and `total_raised` use HCB's current figures and ignore dates. `total_raised` includes bank deposits and transfers in.
- `donations_and_invoices`, `spent` and `transactions` are summed from ledger rows with optional inclusive dates. `transactions` counts all types, transfers included.
- Demo and stale organizations are excluded. Only values above zero are listed (dated kinds). Ties go by name.
- Category input is lower-cased with spaces and hyphens turned into underscores; country matches ignoring case.

### Site stats

- Organization count excludes stale and demo. Total balance excludes stale only.
- Per year: donations and invoices, spending, site money in and out, and transaction count.
- Top 10 balances; organizations and balance per category; 10 countries with most organizations; a world map list by country code with organization count and total raised.
- Card grants by status: count, given, back, still on cards.
- Growth: new organizations per day (by creation date, demo excluded), card grants and their amounts per day, and distinct people who moved money out per day, week, month and year, with how many were new. People are counted for each unit separately, since distinct counts cannot be added up. Only counts are shown.

### Money flow chart names

Who money came from and went to, per type:

| Type | Name used |
| --- | --- |
| Card charge going out | merchant |
| Transfer | other organization |
| Donation, invoice | donor |
| Card grant going out | recipient |
| Reimbursement | person |
| ACH, check, wire, Wise, PayPal going out | payee |

- Each side shows the 10 biggest names overall plus the 3 biggest of each type, at most 22. The rest is folded into "everyone else" per type.
- Same names with different pages are kept apart. Names without a page link to a merchant or payee page, or to a search.
- Served at `/api/flow` with `?site`, `?org=<slug>` or `?user=<id>` (the last is about individuals: Moneta will not build this).

### Donors, sponsors and monthly donors

- Monthly donor count: donation records marked recurring, not refunded, not removed, in the last 30 days.
- Donors (about individuals: Moneta will not build this): identified by the avatar HCB derives from their email, else by name; all anonymous ones together; the identifying key is hashed and stays on the server. Refunded donations do not count. Up to 100 named donors, up to 50 newest donations each.
- Sponsors: grouped by HCB sponsor ID from invoice records, with paid, open and void kept apart, ordered by paid.

### Records that never became a transaction

The records search lists two things, for public organizations:

- HCB records (not cards, donations or fees) with no matching ledger row, whose status is not one that went through (`deposited`, `settled`, `successful`, `sent`, `paid`).
- Rows from HCB's payments page with no transaction and no API record of the same kind and amount within 3 days, which would be the same payment.

The organization's "Failed payments" tab uses a simpler rule: any record except cards and invoices with no matching ledger row.

### Transfers, private and sub-organizations

- Transfer pairing: two rows of type `transfer` with the same linked ID, opposite signs and different organizations. The donor and recipient names are filled from the other side.
- **Private organizations**: known only from names in transfer memos ("Transfer from A to B") where the other side is unknown. A name gets a page only once HCB's transfer lookup confirmed at least one of its transfers as private. The slug is made from the name. A name stops counting once a real organization with it appears. Amounts are flipped: what the public side sent is what the private one received. The page shows totals, months or weeks, and 20 biggest partners.
- **Sub-organizations**: from stored parent links. Parents are walked up to 10 levels for breadcrumbs, and the sub-tree down to 10 levels with a loop guard. Stale sub-organizations are hidden. Parent tags are carried on children. The server code shown does not roll sub-organization money up into the parent.
- **Creator** (about individuals: Moneta will not build this): HCB does not say who made an organization, so it is taken from whoever sent the first team invite between 5 seconds before and 10 minutes after creation.

### HCB replay data

- Spend events: distinct (day, person, organization), from ledger rows plus grant spending in the feed (about individuals: Moneta will not build this; names, and photos for people active on 8 or more days).
- Transfers: the sending side of paired transfers, in whole dollars.
- An organization appears on the first day money moves there. Its size level is 0 under $1, then one level per doubling of the running balance.
- Categories are adjusted: organizations under an HQ parent become satellite events; nonprofits with robotics-like names become robotics teams.
- Automatic captions: name families of 25 or more (generic first words ignored); grant rounds where 40 or more organizations got their first money from the same grant memo, half within 60 days; programs where 100 or more people spent for the first time, a fifth within 60 days. A caption shows when 15% of the group has arrived.
- Groups of 20 or more under one parent, grant rounds, and HQ's YSWS budgets get their own branches.
- Five fixed HCB milestones (2018 to 2025) appear as news.
- Packed as parallel arrays with day gaps, people and organizations numbered busiest first.

### People-based figures

All of these exist in the server code (about individuals: Moneta will not build this):

- A person's money by organization, kind and destination.
- "Worth a look" counts per person: missing receipts, declined charges, refunds, card grants to themselves, payments to a payee with their name.
- A person's transfers between organizations and their teams.
- The people network: everyone on more than one live organization's team.
- People search ordered by transaction count, with spending.

### Inconsistencies to avoid in Moneta

- The organization daily calendar counts feed rows and ledger rows, so a card grant's money can appear twice there. The money flow chart next to it counts ledger rows only.
- The header tagline's transaction count includes feed rows and stale organizations; the stats page count does not.
- Stale organizations are excluded from rankings and stats but not from transaction search, merchants, payees or transfer totals.
- `compare_orgs` takes repayments off the per-year figures but not off the combined figures.
- Demo accounts are out of the organization count but their balances are not removed from total balance.
- `org_grants` filters by status only within the newest 200 grants.

## 13. Server caching and limits

### Kept results (the `kept` helper)

- A result is computed on first request, then served from memory.
- After its lifetime the old value is still returned while one new computation runs in the background. Only the first call after a restart waits.
- Calls that arrive during a computation share it. Nothing refreshes unless someone asks.
- A failed first load is retried on the next call. A failed refresh is logged and the old value stays. An `undefined` result is not kept.
- At most 200 keys per helper; the oldest added is dropped.

| What | Kept for | Key |
| --- | --- | --- |
| Site stats, and a calendar year's daily figures | 5 min | year |
| Unfiltered "browse everything" search totals and breakdowns | 5 min | one |
| Rankings | 5 min | the full query |
| Transfer pairs | 5 min | organizations asked about |
| Merchant list (top 500, no search) | 10 min | exact or grouped |
| People network, card grant money chart | 10 min | one; chart sizes |
| Site-wide money flow names (`/api/flow?site`) | 10 min | one |
| Merchant icon map | 60 min | one; not kept while empty |
| Replay data and its headline numbers | 60 min | one |
| Status page's big counts | 2 min | one |

### Other memory caches

| What | Lifetime | Size |
| --- | --- | --- |
| Header totals (organizations, transactions) | 10 min | one value |
| Records that never became a transaction | 10 min, old list served while reloading | the whole list, searched in memory |
| Paused-scraper warning | 1 min | one value |
| Filter value and creator suggestions | 1 min | trimmed to 1500 entries when over 2000 |
| Images | least recently used | 8 MiB total; only images up to 256 KiB are kept; duplicate fetches are shared |
| Preview images | 1 hour | 4 MiB, oldest dropped |

### HTTP caching

| Response | `Cache-Control` |
| --- | --- |
| Atom feeds | public, 5 min, plus `ETag` and 304 |
| `/api/suggest` | public, 5 min |
| `/api/values`, `/api/creators`, `/api/parents` | private, 1 min |
| `/api/replay` | public, 1 hour |
| `/api/faces` | public, 1 hour |
| Preview images | public, 1 hour |
| `/sitemap.xml` | public, 1 hour |
| Merchant icons | public, 1 day |
| `/llms.txt`, `/robots.txt`, `/opensearch.xml` | public, 1 day |
| `/img` | public, 7 days |
| `/healthz` | `no-store` |

`/api/flow`, `/api/replay` and `/api/person-transfers` also send `x-robots-tag: noindex`.

### Query and page limits

| Where | Limit |
| --- | --- |
| Transaction search | 50 per page, page at most 1000 |
| Other search kinds | 50 per page (25 in MCP) |
| Organization tabs (cards, grants, payments, failed) | 100 per page; asking past the end gives the last page |
| Activity tab | 50 per page |
| Search breakdowns | 8 organizations, 15 types, 8 people, 12 months, 12 statuses (statuses only once a type is picked) |
| Filter value suggestions | 30; typed text cut at 100, query at 500, path at 300 characters |
| Command palette (`/api/quick`) | 2 characters minimum, cut at 100, 5 per group; transactions only from 3 characters |
| Address bar suggestions | 2 characters minimum, 8 organization names |
| `/api/faces` | 100 user IDs and 100 slugs |
| Card grant spending rows | 1000 |
| Merchant and payee pages | 12 top organizations, 12 biggest, 20 spellings |
| Atom feed | 50 entries |
| MCP | see the tool tables; 3 running, 30 waiting |
| Preview image drawing | 2 at once, others wait |
| Requests to HCB | 850 per 5 minutes (`HCB_MAX_REQUESTS`), 85% of HCB's 1000 |

### Database and timeouts

- Postgres through the `postgres` library. `DATABASE_URL`, or else the local Unix socket and database `hcbsearch`.
- The web code sets no pool size, statement timeout or query timeout.
- Speed comes from trigram indexes on the text fields, a generated `search_text` column, and query shapes that pick a page of IDs first and look up extra flags only for those rows.
- Image fetches time out after 10 seconds, with at most 4 redirect hops and 2 MiB.
- Shutdown waits up to `SHUTDOWN_TIMEOUT` (10 s) for open requests.

### Startup, warm-up and readiness

- `bun run start` builds into a new folder and takes over from the running server on the same port; `bun run serve` reuses the newest build. The previous build is kept.
- Order: stop the old server, run migrations, set the warming flag, load the web server, warm up, then start the crawl worker (unless `WORKER=0`), all in one process.
- Warm-up requests these in turn: `/?mode=transactions`, `/stats`, `/status`, `/merchants`, `/rankings`, `/transfers`, `/charts/people`, `/charts/grants`, `/api/replay`, `/charts/replay`. It gives up after 30 seconds and ignores errors.
- `/healthz`: 503 "warming up" during warm-up, 503 "database unreachable" if `select 1` fails, else 200 "ok". A host that waits for a healthy check only sends visitors once the slow pages are cached.

## 14. Other server behaviour

### Searches other than transactions

| Kind | Words match | Order |
| --- | --- | --- |
| Organizations | name, slug, description | exact name or slug, name match, balance, transactions |
| People (about individuals: Moneta will not build this) | name | exact name, then transaction count |
| Cards | card name, owner name | newest issued |
| Card grants | recipient, purpose, status word | newest |
| Records | name, purpose, organization, person, other organization, type label, status (all words) | newest |
| Activity | person or organization name (events have no text) | newest |

- Filters with errors are skipped and the errors returned with the rows.
- A people search made only of other filters returns nobody, so it cannot be used to list or rank everyone.
- The preview above transaction results counts organizations, people, cards, grants and records. Activity is not counted because it is too slow.
- Private organizations appear in organization search by name only.

### Suggestions and lookups

- Filter values (`type`, `status`, `org`, `user`, `tag`, `category`, `merchant`, `to`, `from`) come from the rows the rest of the query finds, scoped to the page you are on (organization, person, card, merchant, private organization), with counts. Values already picked are dropped, and merchants used once are dropped when others were used more.
- ID lookup: `txn_`, `org_`, `usr_` map straight to pages; `act_` to its transaction, organization or person; `crd_` to its grant, card page or a card search; other prefixes through linked records; a bare word as an organization slug, then a grant ID.
- `?at=<txn>` works out which page of the sorted result holds that transaction.

### Atom feeds

- RFC 4287, 50 entries, ledger rows only, only transactions dated in the last 14 days, ordered by when the site first saw them (rows can arrive days after their date).
- Entry IDs are fixed `tag:` URIs, so they do not change with the host.
- Title: organization (on cross-organization feeds), signed amount, memo. Summary: type, pending, category, receipt count or "missing receipt".
- Control characters that XML cannot hold are removed.

### Preview images

- Dark 1200 by 630 PNG, everything inside the middle square because Slack crops to it. Title, one large figure, up to 5 faces and a "+N" count.
- Drawn with satori and resvg using bundled Noto Sans only; characters outside Latin, Greek and Cyrillic are removed. Falls back to a card without pictures.

### Image proxy

- Only HTTPS images from HCB storage, Gravatar and ui-avatars. HCB addresses are served only if they are a known organization logo, user photo or grant recipient photo, never receipts.
- Reason: HCB's image links redirect to signed addresses that change every 5 minutes.
- If the fetch fails, the browser is redirected to the original. Responses carry `nosniff` and a sandboxing Content-Security-Policy.

## 15. Public endpoints

All endpoints are open: no sign-in, no API key, no request rate limit in the app code, and no CORS headers set. "Framework" below means behaviour of SvelteKit or its Node adapter that the project does not write itself. It was not tested.

### JSON API

| Endpoint | Parameters | Response | Limits and caching |
| --- | --- | --- | --- |
| `/api/quick` | `q`, `scope=names`, `only=<kind>` | `{ groups: [{ title, all?, items: [{ label, detail, href, avatar? }] }] }` | `q` trimmed, cut to 100, needs 2 characters; 5 per group; no cache |
| `/api/suggest` | `q` | `[q, [organization names]]` | needs 2 characters; 8 names; `public, max-age=300` |
| `/api/values` | `key`, `v`, `q`, `in` | `{ values: [{ value, label, count, token }] }` | 30 values; server memory 60 s; `private, max-age=60` |
| `/api/parents` | `v` | `{ parents: [{ slug, name, logo, children }] }` | needs 2 characters; 8; `private, max-age=60` |
| `/api/creators` (about individuals: Moneta will not build this) | `v` | `{ creators: [{ id, full_name, photo, orgs, namesakes }] }` | needs 2 characters; 8; server memory 60 s; `private, max-age=60` |
| `/api/faces` | `u` (person ids), `o` (org slugs), comma lists | `{ users: { id: photo }, orgs: { slug: logo } }` | 100 each; `public, max-age=3600` |
| `/api/flow` | `site`, or `org=<slug>`, or `user=<id>` | array of `{ side, type, name, href, cents, count }` | `x-robots-tag: noindex`; the `site` answer is kept 10 min on the server |
| `/api/person-transfers` (about individuals: Moneta will not build this) | `u=<person id>` | `{ user, edges: [{ source, target, amount, count }], orgs: [{ id, slug, name, logo, team, out }] }` | `noindex`; no cache |
| `/api/replay` | none (`v` is only a cache buster) | packed replay data, see below | server memory 1 hour; `public, max-age=3600`; `noindex` |

#### `/api/quick` (command palette, search box suggestions, chart finder)

- Group titles: "Go to", "Organizations", "Users", "Cards", "Card grants", "Transactions". The Users group is about individuals (Moneta will not build this).
- "Go to" appears when `q` looks like an id or slug and resolves to a page. It is left out if the same link is already listed, or if `only` is set.
- `only` returns one kind (`orgs`, `users`, `cards`, `grants`, `transactions`). `scope=names` returns organizations and users only.
- Transactions are matched on memo and need 3 characters, because 2 match most memos and make the newest-first sort slow.
- Order: organizations by exact name or slug first, then balance; people by exact name, then number of organizations; cards, grants and transactions newest first.
- Organizations with transparency mode off are included, with the detail "Transparency mode off" and a `/private/` link.
- `%`, `_` and `\` in the query are escaped, so they match literally.
- Deleted, duplicate and never-settled transactions and organizations no longer public are left out.
- `all` is the link behind "See all".

#### `/api/values` (autocomplete for a search filter)

- `key` is one of `type`, `status`, `org`, `user`, `tag`, `category`, `merchant`, `to`, `from`. Anything else is a 400 "No values for this filter".
- `v` is what is typed after the colon (cut to 100), `q` the rest of the query (cut to 500), `in` the path of the page the search box is on (cut to 300).
- `in` limits values to that page: `/org/<slug>`, `/user/<id>`, `/card/<id>`, `/merchant/<name>` (`?exact`), `/private/<slug>`, or `/`. Any other path is a 404 "Not a search page".
- Values come from the transactions that the rest of the search finds, most common first; those starting with the typed text come first. Values already in the query are left out.
- For filters where several values widen the search, the values already picked do not narrow the list.
- `status` and `type` are matched as words joined by `_`, so words typed with spaces still match.
- For `merchant`, memos used once are dropped when others were used more than once.
- For `user` (about individuals), `token` is the name, or the ID when two people share that name.
- The client also keeps up to 200 answers in memory.

#### `/api/suggest` (browser address bar)

- Organization names only; none with transparency mode off or no longer public.
- Names starting with the text come first, then bigger balances.
- Content type `application/x-suggestions+json`. Under 2 characters it returns an empty list as plain JSON without the cache header.

#### `/api/flow` (detailed money flow chart)

- `site` wins over `org`, which wins over `user`. Unknown organization or person is a 404.
- `org` also accepts an organization id.
- Names per side: the 10 biggest overall plus the 3 biggest of each kind, at most 22; the rest of each kind is folded into one row with `name: null`.
- `href` points to the organization, private organization, person, grant, merchant or payee page, or to a search when there is no page.
- `site` leaves out demo accounts, organizations no longer public, transfers between public organizations and HCB's own bank account sweeps.
- `user` (about individuals: Moneta will not build this) also counts card grant spending seen only in the activity feed.

#### `/api/faces`

- Fills photos and logos into chart lists that only carry ids, as rows appear. Ids must match letters, digits, `_`, `-` (up to 80); others are dropped, duplicates removed.
- The browser remembers what it already asked for and asks again only after a failure.
- The photo half is about individuals (Moneta will not build this).

#### `/api/replay`

- Fields: `start`, `categories`, `countries`, `orgs { name, slug, category, country, born }`, `people { name, photo }`, `events { dd, p, o }`, `transfers { dd, a, b, c }`, `sizes { dd, o, l }`, `moments [{ d, text, orgs }]`, `news [{ d, text }]`.
- Packed to stay small: parallel number arrays instead of objects, each day stored as the gap since the row before, and organizations and people numbered busiest first.
- `people` and `events` are about individuals (Moneta will not build this).
- `news` is a fixed list of five HCB milestones written into the code.
- The replay page asks for it with `?v=<build>` so a new deploy never gets an old browser copy. It is loaded once at server start so the first visitor does not wait.

### Image proxy `/img?u=`

- Reason: HCB's image links redirect to a signed storage address that changes every 5 minutes, so browsers cannot cache them.
- Only `https` addresses on `hcb.hackclub.com` (only `/storage/` paths), `gravatar.com`, `secure.gravatar.com`, `www.gravatar.com` and `ui-avatars.com`. Otherwise 400 "Not an image address".
- HCB addresses must also be a stored organization logo, person photo or grant recipient photo (or already in memory), else 404. This keeps other files such as receipts out. Gravatar and ui-avatars addresses are not checked against the database.
- Fetch rules: at most 4 requests along a redirect chain, 10 s each; redirects only to the allowed hosts, HCB's storage bucket or `i0`-`i3.wp.com`; content type must be `image/*`; at most 2 MiB.
- Memory cache of 8 MiB, least recently used dropped first; only images up to 256 KiB are kept. Requests for the same image at the same time share one fetch.
- Browser cache `public, max-age=604800` (a week). Sent with `nosniff` and a sandbox Content-Security-Policy so an SVG cannot run scripts.
- If the fetch fails it answers 302 to the original address. The pages' `img-src 'self' data:` rule would normally block that redirected load, so the fallback probably only works when the address is opened directly (unverified).

### Merchant logos `/merchant-icons/<file>.svg`

- SVG text stored in the database by the background worker. File name must match `a-z 0-9 . _ -` up to 80, else 404 "No such icon".
- `public, max-age=86400`, sandbox Content-Security-Policy, `nosniff`.
- Every page is sent a map of merchant key to icon file (only merchants with card transactions), rebuilt at most hourly. An empty map is not cached, so a fresh install picks icons up as soon as they exist.

### Static files and framework addresses

- `favicon.ico` (present but not linked in the page head), `favicon.svg`, `favicon.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `manifest.webmanifest`.
- The manifest makes the site installable: `display: standalone`, start and scope `/`, background `#fbfbfc`, theme `#ffffff`. There is no service worker, so no offline mode.
- `/_app/version.json` gives the live build's version. Built scripts and styles are under `/_app/` (framework).
- Pages with server data also answer at `<path>/__data.json` with that data as the client receives it (framework).
- `/mcp`: a browser (GET that accepts HTML) gets the documentation page; other GETs and all POST and DELETE requests go to the MCP server. It is stateless, answers in JSON and refuses request bodies over 64 KiB.

### The `/mcp` documentation page

- One-line description: same data as the site, read-only, no sign-in.
- The server address built from the current origin, a ready one-line terminal command for adding it over HTTP, and how to add it as a custom connector in a chat app.
- A table of tool names with one line each (31 names, written by hand in the page). The people tools in it (`search_users`, `get_user`, `org_donors`, `org_members`) are about individuals (Moneta will not build this).
- It is indexable. Its share card shows the tool count, taken from the server's own registration.
- The project README adds setup snippets for several code editors and command line tools that are not on the page.

### Health check `/healthz`

- Plain text, `cache-control: no-store`.
- 503 `warming up` after a start, 503 `database unreachable`, otherwise 200 `ok` after a `select 1`.
- Warm-up: the start script requests the slow pages once (`/?mode=transactions`, `/stats`, `/status`, `/merchants`, `/rankings`, `/transfers`, `/charts/people`, `/charts/grants`, `/api/replay`, `/charts/replay`), for at most 30 s in total. The site already serves visitors meanwhile; only the health check says no.

### Status page data

There is no separate status API; `/status` loads:

- Organizations: total, crawled, unlisted, no longer public.
- Transactions: on the ledger, feed-only, removed, and the count HCB says to expect.
- Activity events and HCB's total for them; records, cards, organizations with records, payments, grants, grants tied to spending, grant spending transactions.
- Queued jobs by kind and priority, running jobs, the 10 most retried failing jobs with their last error.
- Every schedule with last run, interval and result; the last 12 finished crawls.
- Organization ids seen elsewhere, grouped by status.
- Page-parsing errors and API format errors from the last day, one latest example per kind.
- HCB requests in the last 5 minutes against the limit (850 by default, `HCB_MAX_REQUESTS`), newest activity time, server memory and uptime.
- The big counts are kept 2 minutes; the rest is read on every visit. All of it, including error messages, is public (the page is `noindex` and `/status` is disallowed in robots.txt).

## 16. Feeds, previews and search engines

### Atom feeds

| Feed | Extra parameters |
| --- | --- |
| `/feed.atom` | `q` |
| `/org/<slug>/feed.atom` | `q` (the slug may also be an id) |
| `/merchant/<name>/feed.atom` | `q`, `exact` |

- `q` uses the search box syntax, cut to 500 characters.
- 50 entries. Ledger rows only, dated within the last 14 days, so history filled in later does not show as news.
- Ordered by when the row first appeared on this site, not by HCB's date, so late rows are not hidden under ones a reader already has.
- Entry id is `tag:<site domain>,2026:<transaction id>` with the domain fixed in code, so ids do not change if the site is served from another address. The feed id includes path and query.
- Entry title: organization name (except on the organization feed), signed amount, memo or "(no memo)". Link to `/txn/<id>`. `published` is when it happened, `updated` the later of that and first seen.
- Summary: type, "pending", category, receipt count or "missing receipt".
- Feed author "HCB Search", icon `icon-192.png`. Control characters that XML cannot hold are removed and the rest escaped.
- `cache-control: public, max-age=300` and an `ETag` from a hash of the body; a matching `If-None-Match` gets 304. An empty feed stamps the current time, so its ETag changes on every request.
- Feed discovery `<link>` tags are on the front page and transaction searches (following the query), organization pages and merchant pages.
- The visible "Feed" link copies the feed's address instead of downloading it, shows "Link copied" for 2 s and announces it to screen readers. Modified clicks act normally; if the clipboard fails it opens a new tab. It is meant for feed readers and Slack's `/feed`.

### Link preview images `/og/...`

- Paths: `/og/site`, `/og/org/<slug>`, `/og/merchant/<name>`, `/og/private/<slug>`, `/og/page/<name>`, and about individuals (Moneta will not build this): `/og/user/<id>`, `/og/payee/<name>` (payees can be people), `/og/txn/<id>`, `/og/card/<id>`, `/og/grant/<id>`, `/og/people/<id>[/<org slug>]`.
- `page` names: `feed`, `merchants`, `rankings`, `stats`, `status`, `transfers`, `people`, `grants`, `mcp`.
- Only names and figures from the database are drawn, never text from the address. Key over 200 characters or unknown: 404.
- 1200×630 dark PNG drawn with Satori and resvg. Everything important sits in the middle 630 px square, because Slack crops to it and shows it very small.
- Layout: picture and title (up to 2 lines, smaller for longer titles), one large figure with a label, then up to 5 overlapping faces or logos and "+N".

| Card | Figure | Bottom row |
| --- | --- | --- |
| site | public transaction count | biggest organizations' logos |
| section pages | one number per page (e.g. card spending for merchants, money held for stats) | biggest organizations' logos |
| organization | balance, or total raised | members, those with photos first |
| merchant | spent there | top organizations |
| private organization | received | partner organizations |
| person, payee, transaction, card, grant (about individuals) | spent, paid, amount, spent, granted | organizations or the person |
| one person's money, optionally from one organization (about individuals) | spent or sent | their teams, or that organization |

- Big numbers are shortened ($3.9K, $3.6M, 7.4K).
- Fonts are bundled (Noto Sans) and system fonts are off, so every server draws the same. Characters outside Latin, Greek and Cyrillic (emoji, CJK) are removed.
- Only PNG, JPEG and GIF pictures are drawn, through the same image cache as `/img`. If a picture breaks the renderer, the card is drawn again without pictures.
- At most 2 cards are rendered at once; others wait. Finished PNGs are kept 1 hour in memory, up to 4 MiB. Browser cache `public, max-age=3600`.
- Pages add `?v=<build>` to the image address so chat apps fetch new cards after a deploy.

### Page metadata

- Title: "<page> · HCB Search". Description clipped at 200 characters on a whole word with "…".
- Open Graph: `og:site_name`, `og:type=website`, title, description, URL, image with width and height; `twitter:card=summary_large_image`.
- Indexable pages get a canonical address of origin plus path, with no query, so tabs and filters fold together. Pages marked `noindex` get no canonical.
- `og:url` keeps chosen parameters (`u`, `org`, `only`) so a shared chart view previews as itself.
- Share titles, descriptions and images change with the selection on the transfers, people and grant charts.
- `noindex`: error pages, every search result address, `/feed`, `/status`, `/txn/`, `/card/`, `/grant/`, `/user/`, `/payee/`, `/private/`, `/merchant/<name>?exact`, and the people chart with a person picked.
- Absolute addresses come from the server's origin (`ORIGIN` variable).
- JSON-LD: a `WebSite` with `SearchAction` on the front page; a `BreadcrumbList` on any page with breadcrumbs. `<` is escaped so no name can close the script tag.
- The head also has `theme-color` for light and dark, icons, the manifest and the OpenSearch link.

### OpenSearch, robots, sitemap, llms.txt

- `/opensearch.xml`: lets a browser add the site as a search engine, with search address `/?q=`, suggestions from `/api/suggest`, an icon and a search form address. Cached 1 day.
- `/robots.txt`: disallows `/api/`, `/img`, `/og/`, `/status` for all agents and names the sitemap. Cached 1 day. Preview bots that obey robots.txt may therefore skip the share images (unverified effect).
- `/sitemap.xml`: `/`, `/merchants`, `/stats`, `/rankings`, `/transfers`; every listed, still public organization with a last-modified date (latest activity or crawl); the top 100 merchants. People, transactions and payees are left out on purpose. One file, cached 1 hour.
- `/llms.txt`: what the site is, units and sign of money, freshness, the MCP server, the main page addresses with their tabs, the Atom feeds, the "swap the HCB domain or put an ID after the slash" trick, the full search syntax and the sitemap. It also lists the person pages (about individuals). Cached 1 day.

## 17. Security headers, cookies and caching

### Headers

Added to page and endpoint responses, only where the response does not set its own:

| Header | Value |
| --- | --- |
| `x-content-type-options` | `nosniff` |
| `referrer-policy` | `strict-origin-when-cross-origin` |
| `x-frame-options` | `DENY` |
| `cross-origin-opener-policy` | `same-origin` |
| `permissions-policy` | camera, microphone, geolocation, payment and usb all off |

- Redirect responses with locked headers are copied so the headers can still be added.
- HSTS is not set; the code leaves it to the HTTPS proxy in front.
- Static files are served by the Node adapter before this hook, so they likely do not get these headers (framework, unverified).

Content-Security-Policy on pages (framework adds it, with a nonce for inline scripts):

- `default-src`, `script-src`, `connect-src`, `base-uri`, `form-action`: `'self'`
- `style-src 'self' 'unsafe-inline'` (a few elements use `style=""`)
- `img-src 'self' data:`
- `object-src 'none'`, `frame-ancestors 'none'`
- `/img` and merchant icons send their own stricter policy: `default-src 'none'; style-src 'unsafe-inline'; sandbox`.
- No third-party scripts, fonts or analytics are loaded.

### Cookies and browser storage

No login, no tracking cookies.

| Name | Where | Purpose |
| --- | --- | --- |
| `tz` | cookie | viewer's time zone, so the server writes times correctly |
| `locale` | cookie | viewer's language, same reason |
| `cw` | cookie | last chart width, so the server draws charts at the right size |
| `theme` | localStorage | `light` or `dark`; removed for system |
| `hcbsearch-status-history` | sessionStorage | progress samples on the status page, for ETAs across reloads |

- All three cookies: `path=/`, one year, `SameSite=Lax`, set by page script (not `HttpOnly`, no `Secure`).
- `tz` and `locale` are written on every page load by a small inline script that runs before first paint. The same script applies the saved theme so there is no flash.
- The server validates them: time zone must be accepted by `Intl`, locale must be supported, width must be a whole number from 100 to 4000.
- Picking a theme also switches the matching `theme-color` so the browser bar matches. Storage being blocked is tolerated.

### Client behaviour that affects requests

- Links preload data on hover and code when they scroll into view.
- Auto refresh only while the tab is visible and focused, and once on return: front page every 30 s, status every 10 s.
- Chart choices are written into the address without adding history entries, so a copied link opens the same view.
- Pagers keep their place on screen after the next page loads (only within 15 s of the click).

### Server-side caching

HTML pages get no cache headers from the app. They differ by the `tz`, `locale` and `cw` cookies, which matters if a shared cache is put in front.

| What | Kept for |
| --- | --- |
| Header totals | 10 min |
| Paused scraper list (warning strip) | 60 s |
| Merchant icon map | 1 hour |
| Merchant list (top 500) | 10 min |
| Rankings | 5 min |
| Stats | 5 min |
| Browse-everything search summary | 5 min |
| Transfer edges | 5 min |
| People and grant chart data | 10 min |
| Site-wide money flow ends | 10 min |
| Replay data | 1 hour |
| Status big counts | 2 min |
| Share images | 1 hour, 4 MiB |
| Proxied images | until pushed out, 8 MiB |

Most of these use one helper: after expiry the old value is returned at once while a new one loads, so only the first request after a restart waits; nothing is recomputed until asked for; concurrent loads are shared; at most 200 keys per cache.

## 18. Redirects, errors and new builds

### Redirects

| From | To | Code |
| --- | --- | --- |
| `/charts` | `/charts/people` | 307 |
| `/graph` | `/transfers` (keeps the query) | 308 |
| `/replay` | `/charts/replay` (keeps the query) | 308 |
| `/charts/person?u=` | `/charts/people?u=` | 308 |
| `/?q=<words> in:<kind>` | that kind's search | 303 |
| `/org/<slug>` of an organization with transparency mode off | `/private/<slug>` | 307 |
| `/<id or slug>/...` | resolved page, else 404 "Nothing here matches that id" | 302 |

Bare id resolving (also used by the palette's "Go to"):

- Only letters, digits, `_`, `-`, up to 80 characters.
- `/hcb/<x>` is read as `txn_<x>`; `/grants/<id>/spending` as the grant; for anything else only the first segment counts, so organization subpages land on the organization.
- `txn_`, `org_`, `usr_` go straight to their page without checking that it exists.
- `act_` (activity event): its transaction, else organization, else person.
- `crd_`: the card grant that used that card, else the card page, else a transaction search for that card if purchases name it.
- Any other prefix (donation, invoice, transfer and so on): its transaction, else its organization.
- No prefix: organization slug (any letter case), else card grant id.

### Error pages

- One error page inside the normal header and footer: "Not found" for 404, otherwise "Something went wrong", the specific message when there is one ("Organization not found", "Transaction not found", "User not found", "No card transactions at this merchant" and so on), and links to Search and the feed. `noindex`.
- There is no custom handler for unexpected errors, so visitors see the framework's generic message.

### Versions and deploys

- The build version is the short git commit, plus `-dirty-<time>` for uncommitted changes, or a timestamp without git. It is used in `/_app/version.json`, share image addresses and the replay data address.
- The app does not poll for new versions. The framework falls back to a full page load if an old page cannot load code after a deploy (unverified).
- `bun run start` builds into a new timestamped folder (a running server's files never change), stops the previous server on the same port using a pid file, runs migrations, serves, warms up, and keeps 2 builds (plus any another port is using). `bun run serve` does the same with the newest existing build.
- SIGTERM or Ctrl+C stops cleanly: open requests get 10 s (`SHUTDOWN_TIMEOUT`), the worker hands back its jobs; a second signal quits at once.
- Defaults: `HOST` 127.0.0.1, `PORT` 3000, `ORIGIN` `http://localhost:<port>`, `WORKER=0` serves without the worker.

## 19. Data sources

Everything shown comes from public, signed-out requests. No API key, token or login cookie is sent.

### HCB public API v3 (`https://hcb.hackclub.com/api/v3`)

| Endpoint | Parameters | Used for |
| --- | --- | --- |
| `/organizations` | `page`, `per_page=100` | Public organization list, with balances and total raised |
| `/organizations/<id>` | none | One organization: gone from the list, unlisted, or newly found |
| `/organizations/<id>/transactions` | `page`, `per_page=100`, `expand` | Ledger crawls |
| `/organizations/<id>/transactions` | `per_page=1`, no `expand` | Count only, read from the `x-total` header |
| `/organizations/<id>/cards`, `transfers`, `invoices`, `donations`, `ach_transfers`, `checks`, `wire_transfers`, `wise_transfers`, `check_deposits`, `reimbursed_expenses`, `hcb_fees` | `page`, `per_page=100` | Records per organization, including ones that never reached the ledger |
| `/activities` | `page`, `per_page=50`, `expand=card_charge` | Detecting new activity, history walk, exact times |
| `/transfers/<id>` | none | Finding the other organization of a transfer |
| `/card_charges/<id>` | `expand=transaction`, header `X-HCB-Transaction-Engine: ledger` | Which card a swipe used and whether it settled |
| `/transactions/<id>` | `expand` | Manual repair command for old check deposits only |
| `/directory/organizations` | `page`, `per_page=100` | Description, country, continent, missions, climate flag, partners |

- `expand` on ledger crawls asks for: `card_charge`, `ach_transfer`, `wise_transfer`, `wire_transfer`, `donation`, `transfer`, `check`, `invoice`, `check_deposit`, `reimbursed_expense`, `hcb_fee`.
- Paging is driven by the `x-total` and `x-total-pages` response headers.

### HCB pages outside the API (`https://hcb.hackclub.com`)

| Address | Format | Gives what the API does not |
| --- | --- | --- |
| `/<slug>/sub_organizations.csv` | CSV | Parent and child links, tags a parent gave a child |
| `/exports/<slug>.csv` | CSV | Transaction categories (the only public source, per the code). HCB streams it only for organizations with 300 or fewer transactions; bigger ones get a form page, which is skipped |
| `/<slug>/transfers` or `/<slug>/payments` (`per=100`) | HTML | Outgoing payments with status, recipient, "For" text, including failed ones (about individuals: Moneta will not build this) |
| `/<slug>/card_grants/card_overview` (`per=200`, header `Turbo-Frame`) | HTML fragment | Every card grant with recipient, purpose, amount, balance, avatar (about individuals: Moneta will not build this) |
| `/grants/<id>/spending` (`frame=1`, `per=200`) | HTML | A grant's own ledger, with receipt and comment counts and status badges |

### Third parties

- GitHub, for merchant logos from `hackclub/yellow_pages`: one request to `api.github.com` for the newest commit of `main`, then a tarball from `codeload.github.com` only when the commit changed.
- The web process (not the crawler) fetches images on demand while a visitor loads a page: HCB `/storage/` files, Gravatar, `ui-avatars.com`, and the redirect targets (an S3 bucket and `i0`-`i3.wp.com`). These requests do not go through the HCB rate limiter.
- `scripts/world-map.ts` is a manual build step that uses Natural Earth country shapes and ISO codes downloaded from jsDelivr.

### Request behaviour

- `User-Agent` is `hcbsearch-crawler` (no contact address or URL). Yellow pages requests use `hcbsearch`.
- The crawler code does not read `robots.txt` and sends no conditional (`ETag`, `If-Modified-Since`) headers.
- Timeout: 60 s per HCB request.
- JSON requests follow redirects. CSV and HTML requests do not; the redirect is treated as "not public" or handled by the caller.

### Rate limiting

One limiter is shared by all HCB requests in a process.

| Limit | Value |
| --- | --- |
| HCB's own limit, as the code states it | 1,000 requests per 5 minutes per IP, fixed windows on the clock, no `Retry-After` on 429 |
| Crawler limit | `HCB_MAX_REQUESTS`, default 850 in any sliding 5 minutes (85%, to leave room for a browser on the same IP) |
| Per minute | limit divided by 5, rounded up (170 by default), so a fresh window does not go out in one burst |
| In flight | `HCB_CONCURRENCY`, default 8 |

- The count survives restarts: requests per minute are written to the `hcb_requests` table every 5 s (rows older than 1 day are deleted). A new process loads the last 6 minutes and spreads each minute's requests across it.
- Two processes running at once only share what was logged before each started. The README warns against running manual commands during a backfill for this reason.

### Errors, retries, backoff

- 429: the whole limiter pauses, for `Retry-After` seconds if sent, otherwise until 1 s after the next 5-minute clock boundary. The request is then repeated. There is no cap on repeated 429s.
- Network errors, timeouts and 5xx: retried with waits of 2, 4, 8, 16 s (5 tries at most).
- Other 4xx: not retried. 403 and 404 mean "exists but is not public".
- Job failures have their own backoff, and HTML scrapers pause themselves (both below).

### Parsing safety checks

- **Shape checks (zod).** Only the fields the crawler reads are checked; extra fields pass. IDs must carry the expected prefix, money must be whole cents, dates must look like dates, and some transaction types must include their linked object.
- In a list, if more than half the items fail, nothing is stored and the run fails. Otherwise the bad items are left out, and up to 3 are logged to `api_errors`. A single-object response that fails throws.
- Card charge lookups: if more than half of one round is off, nothing is marked.
- **CSV:** a missing expected column throws and is logged. A small own parser handles quotes, doubled quotes, commas and newlines inside fields. A response with the wrong content type counts as "nothing there".
- **HTML:** parsed with regular expressions. A table's headers must match exactly, and rows must have the expected values (unknown payment kinds, missing dates or amounts throw). A page with no `<table>` at all is read as an empty list, so a redesign that drops tables would not be detected, and for payments and grant spending it would replace stored rows with nothing.
- A list stops at the first page with fewer rows than the page size, and fails after 500 pages. A redirect on page 2 or later returns only what was read so far.
- **SVG from GitHub:** rejected if over 24,000 bytes, if it contains scripts, `foreignObject`, entities, event handlers, `javascript:` or outside links, if it is wider than 1.5 times its height, or if it is on a hand-made list of wordmarks.
- **Privacy scrub:** for donations marked anonymous, donor details are replaced with "Anonymous" in transaction and record rows, raw JSON included. Activity events are stored as received.

## 20. Crawler and scheduler

### Worker

- One worker at a time, held by a Postgres advisory lock. A second one stays idle (dev) or waits for the lock, polling every 2 s (start script).
- On taking the lock it puts back jobs and schedules left marked as started by a dead worker, and redoes merchant names in case the cleanup rules changed.
- A tick every 15 s starts every due schedule. Schedules run in parallel, never two copies of one. An interval is counted from the end of the last run. A failed schedule is retried after 3 minutes. State lives in `scheduler_state`, so due times survive restarts.
- Logs the total HCB request count every 15 minutes.

### Scheduled tasks

"Busy" means more than 20 queued jobs (not counting `objects` jobs). "First passes" means the activity history walk is unfinished or some organization has never had its records read.

| Name | Every | What it does | Budget per run | Held back when |
| --- | --- | --- | --- | --- |
| `hot` | 1 min | Reads `/activities` back to the last event seen; queues recent crawls; refreshes balances from the events | up to 60 pages of 50 | never |
| `activity-history` | 1 min | Walks the whole activity feed once, newest first | 30 pages, 4 in flight | busy; stops for good when done |
| `org-list` | 1 h | Re-reads the public list; queues a full crawl for never-crawled organizations | all pages, 6 in flight | never |
| `unlisted` | 24 h | Re-reads every public but unlisted organization | 1 request each, 4 in flight | never |
| `directory` | 24 h | Directory fields | all pages | never |
| `rescan` | 24 h | Queues a 30-day recrawl for organizations with transactions in the last 30 days (catches settled amounts and edited memos) | no requests itself | never |
| `count-check` | 5 min | Compares `x-total` with stored rows plus known repeats | 100 organizations, 1 request each | busy, or first passes |
| `discover` | 10 min | Finds organizations not on the list; also rebuilds private organization names | `DISCOVER_TRANSFERS` (60) unchecked transfers, plus up to 240 named ones and one per new name; 30 new IDs | transfer lookups off while busy or in first passes |
| `sub-orgs` | 10 min | Sub-organization CSVs: never read, older than 30 days, or a parent older than 1 day | 30 organizations, 2 in flight | never |
| `objects` | 3 min | Queues record crawls for organizations never read or older than 7 days | tops the queue up to 150 when under 50 | never |
| `exports` | 2 min | CSV exports for organizations with 1 to 300 transactions, again at most weekly and only after a newer crawl | 60, or 30 when 50+ jobs queued; 3 in flight | never |
| `payments` | 5 min | Payments pages for organizations that send money out; again when a new payment appears; login-walled ones after 30 days | 20 organizations, 2 in flight | HTML pause; skipped when nothing changed (checked at least hourly) |
| `card-grants` | 5 min | Grant lists: new grant on the ledger, or weekly while grants are active; then works out grant cards | 30 organizations, 2 in flight | same |
| `grant-spending` | 2 min | Spending pages of grants whose balance moved, or with pending rows older than 12 h | 300 grants, or 40 when 50+ jobs queued; 6 in flight | HTML pause |
| `feed-txns` | 2 min | Makes searchable rows from transactions seen only in the feed; sets duplicate and never-settled flags | local, up to 25 batches of 2,000 | skipped when unchanged |
| `feed-cards` | 2 min | Looks up cards and settlement of feed swipes | `FEED_CARD_LOOKUPS` (240); 40 or 260 during first passes; 6 in flight | busy (after first passes) |
| `link` | 2 min | Pairs transfer sides and canceled grant returns | local | skipped when unchanged |
| `yellow-pages` | 6 h | Merchant logos | 1 GitHub request, plus a download on change | never |

The explanatory comment at the top of the worker file is behind the code in places (it says `objects` every 10 minutes, 3 history requests in flight, 10 grant lists per round). The table follows the code.

### Job queue

| Job | Queued by | Priority |
| --- | --- | --- |
| `recent` | `hot` (from 3 days back, or further if the events are older) | 100 |
| `recent` or `full` | `count-check` (first mismatch: last 30 days; second in a row: full) | 50 |
| `full` | `discover`, for a newly found organization | 40 |
| `recent` | `rescan` | 20 |
| `full` | `org-list` backfill | 10 |
| `objects` | `objects` | 5 |

- `WORKER_JOBS` (default 3) slots take jobs by priority, then due time, using `skip locked`. An empty queue is polled every 5 s.
- One queued job per kind and organization. Queuing again keeps the higher priority and the older start date, and clears any wait.
- A failed job waits 2, 4, 8, 16, 32, then 60 minutes. There is no attempt limit, so a job that always fails stays and counts towards "busy".
- A `recent` request that arrives while the same job is running merges into the running row, which is deleted when it finishes. By reading the code, that request is lost until a later check picks it up.

### How each crawl works

- **Full ledger crawl:** all pages, 4 in flight, upserting as it goes. Records pages, rows, distinct IDs, repeats and `x-total` before and after in `crawl_runs`.
- **Recent crawl:** newest pages until every settled row on a page is older than the start date, 50 pages at most. Never marks anything deleted.
- **Record crawl:** only endpoints that can have data. With no ledger rows: cards and invoices. Otherwise donations, HCB fees and reimbursements are skipped unless the ledger has that type.
- **Org list safety:** if fewer than 95% of `x-total` organizations were seen, it throws and skips the "gone from the list" checks.

### Detecting new activity

- The `hot` task keeps the newest event time as a cursor and reads the feed until it meets an older event. The cursor moves only after the whole catch-up worked.
- After downtime it reads up to 60 pages (the code calls this a few days). Past that, older new events are skipped and the task result says so.
- Organizations with new events get a high-priority recent crawl; unknown ones go to the lookup list.
- Backstops: `count-check`, the daily `rescan`, and `x-total` on each crawl.

### History walk details

- The position is a row offset. Since new events push older ones to later pages, walking forward can repeat events but not skip them.
- Pages are 50 because 100 hit HCB's 30 s timeout on deep pages (per a code comment).
- If HCB cannot render a page (any error under 500, or broken JSON), it is fetched again in pages of 10, then 1, so only the broken events are skipped. A blanket refusal such as a 403 would be treated the same way and multiply requests.

### Skipping work when nothing changed

In-memory counters (`ledger`, `feed`, `cards`, `grants`, `orgs`) go up only when a write really changed something. Re-checks that scan whole tables run only when a counter they read moved, and at least every 24 h (1 h for the payment, grant and card lookup rounds).

### Removed and changed records

| Data | Rule |
| --- | --- |
| Ledger transactions | Soft delete (`deleted_at`) only after a full crawl where `x-total` did not change and distinct IDs plus repeats equal it. Unmarked if listed again |
| Per-organization records | Soft delete per endpoint, only when `x-total` equals the IDs received |
| Organizations | Dropped from the list: fetched one by one. Answers: kept, `listed = false`. 403 or 404: `stale = true`, data kept. Stale ones are left out of totals and rankings |
| Feed-only rows | Never deleted; hidden by `ledger_dup` or `never_settled`. Become ledger rows if they show up on a ledger |
| Payments, export rows, grant spending rows | Replaced wholesale per organization or grant |
| Card grants, users, team memberships, parent links, activity events | Added or updated only; no removal |

- A stale organization is cleared only by the public list or a direct re-read; stale ones are not re-read on a schedule, so one that becomes public again but unlisted can stay stale.
- An ID already judged private in `org_refs` is not looked up again.
- Each transaction stores `first_seen_at` and `last_seen_at`. Changed values overwrite old ones; no version history is kept.
- Transfer and payment recipients filled in by linking are preserved when the API row is written again.

### Command line jobs (`bun run crawl <command>`)

| Command | Does |
| --- | --- |
| `orgs` | Refresh the public list |
| `txns <slug or id>...` | Full crawl now (2 at a time), then pair transfers |
| `objects <slug or id>...` | Records of those organizations |
| `discover [N]` | Look for unlisted organizations, N lookups (default 60) |
| `link` | Pair transfers and grant returns, rebuild private names |
| `check` | Compare stored rows with each organization's `x-total` from its last crawl ("gate 1") |
| `merchants` | Redo merchant names |
| `grants` | Re-pair all grant spending and cards |
| `deposits` | Re-fetch check deposits stored before HCB exposed their link |
| `funding` | Re-link grant funding and top-ups (missing from the usage message) |

## 21. Linking transfers, payments and grants

Matching on HTML and CSV rows is needed because they carry no transaction IDs. Most of it is guesswork by amount, time and text.

### Transfers

- Two ledger rows with the same linked transfer ID, opposite signs and different organizations are paired, filling in the other organization on both.
- Unpaired transfers are looked up one by one. The answer is stored as `public`, `private` (403, or no sending organization in the reply), `missing` (404) or `odd`.
- For organizations known only through HCB's memo ("Transfer from A to B"), the name is parsed out and, if HCB said at least one of its transfers is private, totals are built into `private_orgs`. This republishes figures about organizations that turned transparency off.

### Shared matching rule

One to one, inside a time window, same amount unless relaxed; a name match beats a closer date.

| Link | Rule |
| --- | --- |
| Payments page to ledger | Same amount, ledger date from 2 days before to 30 days after. Wise leftovers: by recipient name, any amount |
| CSV export to ledger | Pass 1: same date, amount and memo. Pass 2: same memo and sign within 5 days. Category comes from the largest row |
| Grant to its funding row | Same amount, -1 to +3 days; topped-up grants by name with a row no bigger than the grant (about individuals: Moneta will not build this) |
| Funding, top-up, return rows | Exact memo and opposite amount, -1 to +3 days; replaces earlier guesses |
| Grant spending to feed swipes | Same amount and merchant, 5 days before to 1 day after; recipient's swipes only (about individuals: Moneta will not build this) |
| Grant to card | The card most of its paired swipes used, with sanity checks; a second, display-only guess uses card issue order (about individuals: Moneta will not build this) |
| Grant to its recipient's user | Identical avatar address, only if unique (about individuals: Moneta will not build this) |

### Hiding feed rows

- Duplicate of a ledger row: the card also appears on the ledger, or (card unknown) same person and amount within 5 days.
- Never settled: the card lookup says declined, or the swipe is over 30 days old, still pending, and absent from a grant page or ledger fetched at least 7 days after it. The flag is recalculated each run and can clear.
- A card lookup reads as declined when the transaction comes back at 0 for a non-zero charge. Pending swipes older than 7 days are asked about again every 3 days while HCB says pending.

## 22. Database

Postgres (18 in `compose.yaml`; the upserts use `old` and `new` in `RETURNING`, which is new in 18). The only extension is `pg_trgm`. Money is stored as whole cents in `bigint`.

### Tables

| Table | Purpose | Important columns | Indexes (besides primary key) |
| --- | --- | --- | --- |
| `orgs` | Organizations | `slug`, `name`, `category`, `transparent`, `demo_mode`, `frozen`, `listed`, `stale`, four balance columns, `total_raised_cents`, `txn_total`, directory fields, one `*_fetched_at` or `*_checked_at` per crawl type, `count_mismatches`, `last_activity_at`, `raw` | unique `slug`; trigram `name`; hash `logo` |
| `users` | People (about individuals: Moneta will not build this) | `full_name`, `photo`, `admin`, `auditor` | trigram name; photo hash and photo path |
| `org_members` | Team membership (about individuals: Moneta will not build this) | `org_id`, `user_id`, `last_seen_at` | `user_id` |
| `transactions` | Ledger and feed-only rows | `date`, `amount_cents`, `memo`, `type`, `pending`, `source` (`ledger` or `feed`), `occurred_at` and `time_source`, `linked_id`, `card_id`, `merchant`, `merchant_key`, `category_*`, `tags`, receipt and comment counts, person and counterparty columns, `deleted_at`, `ledger_dup`, `never_settled`, `charge_state`, `raw`, generated `search_text` | 27: date and sort orders, organization, type, absolute amount, tags, 5 trigram indexes (search text, memo, three name columns), and partial ones for transfers, cards, grants, feed, merchant, status, payee |
| `activities` | Every public activity event | `key`, `created_at`, `org_id`, `user_id`, `txn_id`, `raw` | time, organization, user, transaction, key, and a partial one for card swipes |
| `objects` | Records from per-organization endpoints; keyed by `(id, org_id)` | `kind`, `txn_id`, `status`, `amount_cents` (sign differs by kind), `happened_at`, `name`, `other_org_id`, `raw`, `deleted_at` | organization and kind, transaction, user, other organization, trigram name |
| `org_parents` | Child to parent links | `parent_id`, `tags` | `parent_id` |
| `org_refs` | IDs seen but not yet known | `status` (`pending`, `public`, `private`), `source` (`ledger`, `transfer`, `activity`, `sub_org`, `directory`, `objects`) | none |
| `private_orgs` | Private organizations known by name | `slug`, transfer count, received and sent cents, first and last date | none |
| `export_rows` | CSV export rows | `(org_id, n)`, `date`, `memo`, `amount_cents`, category, matched `txn_id` | `txn_id` |
| `payments` | Payments pages | `kind`, `created_at`, `status`, `name`, `purpose`, `amount_cents`, `txn_id` | `txn_id` |
| `card_grants` | Grants | `status`, `recipient`, `purpose`, `amount_cents`, `balance_cents`, `card_id`, `user_id`, `funding_txn_id`, `return_txn_id` | organization and date, card, funding, return, photo hash |
| `card_grant_items` | A grant's spending rows | `at`, `kind`, `memo`, `amount_cents`, `status`, receipt and comment counts, `txn_id` | `txn_id`; partial for pending |
| `grant_cards` | Guessed grant cards, rebuilt each round | `card_id`, `org_id`, `grant_id` (empty when unclear) | `grant_id` |
| `merchant_icons` | Logos | `file`, `svg`, `keys` | none |
| `jobs` | Work queue | `kind`, `org_id`, `priority`, `since`, `run_after`, `attempts`, `last_error`, `started_at` | unique kind and organization; pick order |
| `scheduler_state` | One row per schedule | `last_run_at`, `cursor`, `total`, `last_result`, `every_ms`, `started_at` | none |
| `crawl_runs` | One row per full crawl | pages, rows, distinct IDs, totals before and after, `error` | organization and start time |
| `hcb_requests` | Requests per minute | `minute`, `n` | none |
| `api_errors` | Responses and CSVs with an unexpected shape | `endpoint`, `message`, `at` | `at` |
| `html_errors` | Pages that did not parse | `page`, `url`, `message`, `at` | page and time |
| `schema_migrations` | Applied migrations | `name`, `applied_at` | none |

- `transactions.engine` is created by the first migration and not used by the code.
- Nothing prunes `api_errors`, `html_errors` or `crawl_runs`.

### Migrations

Plain SQL files run in name order at start, each in a transaction, under an advisory lock so processes starting together take turns.

| No. | Added |
| --- | --- |
| 001 | `pg_trgm`; `orgs`, `users`, `org_members`, `transactions`, `crawl_runs` |
| 002 | Transfer linking: `counterparty_org_id` (renamed), `linked_id` |
| 003 | `listed`, count-check and activity columns, `anonymous`, `org_refs`, `jobs`, `scheduler_state` |
| 004 | Soft delete (`deleted_at`) |
| 005 | `occurred_at`, `time_source`, a temporary activity time table |
| 006 | `hcb_requests` |
| 007 | `activities` (replaces the time table, restarts the history walk), `objects` |
| 008 | `scheduler_state.total` for progress bars |
| 009 | Feed rows (`source`), card lookups, `ledger_dup` |
| 010 | `org_parents`, directory fields |
| 011 | `export_rows`, categories |
| 012 | `payments`, `card_grants`, `card_grant_items` |
| 013 | `html_errors` |
| 014 | Receipt and comment counts on grant rows |
| 015 | Card index |
| 016 | Recipient avatar, `grant_cards` |
| 017 | Grant returns |
| 018 | Grant funding index |
| 019 | Merchant memo index |
| 020 | `merchant`, `merchant_key` |
| 021 | Image address hash indexes |
| 022 | Schedule timing columns |
| 023 | `never_settled` |
| 024 | Declined flag on grant rows (re-fetches affected grants) |
| 025 | Grant row `status` replaces the declined flag |
| 026 | Invoice times taken from `invoice.paid` |
| 027 | Sub-organization tags |
| 028 | `charge_state` |
| 029 | `api_errors` |
| 030 | Pending feed index |
| 031 | `transfer_lookup`, other names, `private_orgs` |
| 032 | Fills in the check deposit type on old rows |
| 033 | Status index |
| 034 | Rebuilds the date sort index (nulls last) |
| 035 | Fixes payment recipient names and re-reads those pages |
| 036 | Index so card activity is found without reading raw JSON |
| 037 | Payee index |
| 038 | `merchant_icons` |

Several migrations (024, 025, 027, 035) force a re-fetch by clearing a "fetched" marker.

## 23. Running and deploying it

Needs Bun and Postgres. The web app and the worker normally run in one process.

### Package scripts

| Script | Does |
| --- | --- |
| `start` | Build a new version and take over from the running one |
| `serve` | Same, using the newest existing build |
| `dev` | Migrate, Vite dev server, worker; stops both together, including when Vite quits on its own |
| `worker` | Migrate and run the worker only |
| `migrate`, `crawl` | Migrations, manual jobs |
| `build`, `preview`, `check`, `test` | Vite build and preview, type check, tests |

### Restart behaviour (`scripts/start.ts`)

- Each build goes into its own timestamped folder under `builds/`, so files of a running server never change.
- Order: build, send SIGTERM to the previous server on the same port and wait for it to exit, migrate, start serving, warm up, start the worker.
- This is a fast restart, not zero-downtime: nothing listens between the old server stopping and the new one starting.
- A PID file per port under `.run/`. Before killing, it checks that the PID is still this start script (on systems with `/proc`).
- Old builds are deleted, keeping the one before and any served on another port.
- Warm-up loads 10 slow pages once, 30 s limit in total. `/healthz` answers 503 during warm-up or when the database is unreachable, otherwise 200, never cached.
- Stop: first SIGTERM or Ctrl+C stops accepting connections, finishes open requests (`SHUTDOWN_TIMEOUT`, 10 s), hands back running jobs without counting an attempt, and writes out the request count. A second signal quits at once; a hard limit (20 s by default) applies. Running crawls are not waited for.

### Docker

- Two-stage build on Bun Alpine images: build, then a production-only install that copies the build, crawler, migrations, scripts and shared library. Listens on `0.0.0.0:3000`.
- `compose.yaml`: the app plus `postgres:18` with a `pg_isready` health check, a named volume, restart unless stopped, and a fixed sample password meant for local use.
- The build version is the git commit (plus a time stamp for uncommitted changes), so a deploy can check which is live. `.git` is excluded from the Docker context, so image builds get a time stamp instead.

### Headers

- Every response: `x-content-type-options`, `referrer-policy`, `x-frame-options: DENY`, `cross-origin-opener-policy`, a `permissions-policy` turning off camera, microphone, location, payment and USB.
- Pages have a Content Security Policy that allows only the site's own scripts, connections and images (plus `data:` images; inline styles allowed). HSTS is left to the HTTPS proxy.

### Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | local socket `/run/postgresql`, database `hcbsearch` | Postgres |
| `ORIGIN` | `http://localhost:<PORT>` (start script) | Public address used in full links |
| `HOST` | `127.0.0.1` (`0.0.0.0` in Docker) | Listen address |
| `PORT` | `3000` | Listen port |
| `SHUTDOWN_TIMEOUT` | `10` | Seconds to finish open requests |
| `WORKER` | on | `0` runs the web app only |
| `BUILD_OUT` | `build` | Build output folder |
| `NODE_ENV` | `production` in Docker | Standard |
| `HCB_MAX_REQUESTS` | `850` | Requests per 5 minutes |
| `HCB_CONCURRENCY` | `8` | Requests in flight |
| `WORKER_JOBS` | `3` | Jobs at once |
| `DISCOVER_TRANSFERS` | `60` | Transfer lookups per discover run |
| `FEED_CARD_LOOKUPS` | `240` | Card lookups per round (not in the README) |
| `ACTIVITY_PAGES` | `30` | History pages per run |
| `ACTIVITY_CONCURRENCY` | `4` | History pages in flight |
| `ACTIVITY_PER_PAGE` | `50` | Events per history page |

### Health and monitoring

- The status page shows the schedules, queue, failing jobs, last crawls, requests in the last 5 minutes against the limit, and the last day's `api_errors` and `html_errors`.
- An HTML page type (payments, grant lists, grant spending) pauses after 5 parse failures within 6 hours and resumes by itself as they age out. Every page of the site then shows a notice that those details may be out of date. A page that fails is marked as fetched so it does not block the others.

### Developer tooling

- `scripts/og-preview.ts` renders one link preview image of every kind from a running server, plus two contact sheets (needs ImageMagick).
- `scripts/world-map.ts` regenerates the map data used on the stats page.

### Tests

Run with `bun test`. No `.github` folder, so no CI workflow is in the repository.

| File | Tests | Covers |
| --- | --- | --- |
| `crawler/hcb.test.ts` | 5 | Limiter window, seeding, flush, `Retry-After` and next-window wait |
| `crawler/shapes.test.ts` | 7 | Accepts extra fields, catches renamed or retyped ones, half-bad rule, CSV columns, endpoint names |
| `crawler/html.test.ts` | 8 | Money and entity parsing, the three HTML tables (invented people), changed headers throw |
| `crawler/match.test.ts` | 9 | Pairing rules |
| `crawler/normalize.test.ts` | 11 | Anonymous scrub, row mapping, CSV parsing, times, charge state |
| `crawler/changes.test.ts` | 3 | Skip-when-unchanged |

There are no crawler tests for the database code, the crawl tasks, the worker, migrations or the logo import. `src/lib` has its own tests.

## 24. Lessons for Moneta

### Copy

- One shared limiter well below HCB's limit (85%), with a per-minute cap. A sliding window is safe against HCB's fixed windows.
- Persist the request count so restarts do not burst past the limit.
- On 429, pause everything until the next window, not only the failed request.
- Retry only network errors and 5xx, with doubling waits. Treat 403 and 404 as "not public".
- Validate just the fields you read. Store nothing when most of a response is off, and record why. Check CSV headers before reading.
- Refuse to act on incomplete data: the 95% rule for the organization list, and marking rows deleted only when `x-total` reconciles. For totals, do not publish a new total from a partial pass.
- Move a cursor only after the whole batch worked.
- Use cheap signals: `per_page=1` gives a transaction count, and the organization list already carries balance and total raised (one request per 100 organizations). A totals-only collector may need little else.
- Use a database lock so only one collector runs, and one for migrations.
- Record when each figure was fetched, and show on the site when a source is failing or stale.
- Precompute and cache totals; let `/healthz` report "warming" until they are ready.
- Keep money as whole cents.

### Avoid

- People tables, team lists, recipient names, avatars, and any matching of cards or grants to a person. Drop person fields at parse time, and do not store raw JSON, which keeps names.
- Fetching anything from outside while serving a visitor (HCB Search's image proxy does).
- Scraping HTML pages that mostly list people. Totals-only rules them out.
- Rebuilding figures for organizations that turned transparency off (`private_orgs`), and keeping their old data visible. When an organization goes private, drop it from totals and delete what is no longer needed.
- Presenting guessed links as fact. Rules based on amount and time windows can pair the wrong rows. "Never invent numbers" means counting only what a source states, and saying what is not covered (public organizations only, data possibly a day or two old).
- Different inclusion rules for the same figure. In HCB Search the site header counts feed rows and stale organizations' transactions, the stats page does not, and the money-held sum includes demo organizations while the organization count beside it does not. Define each total once.
- Treating "no table found" as "no data". Require a positive sign of an empty result before replacing stored data.
- Splitting a refused request into many smaller ones. Stop and back off on 401, 403 or repeated errors.
- A `User-Agent` with no way to reach the operator. Use a project name and project URL.
- Unlimited job retries, and error tables that grow forever.
- Running manual commands beside the worker with a separate request count. Send all requests through one process or one shared counter.
- Merging a new request into a job that is already running, which can drop it.
- Check HCB's `robots.txt` and terms yourself before using any page outside the API; this code does not.
- HCB Search has no licence: take the ideas, write the code fresh.
