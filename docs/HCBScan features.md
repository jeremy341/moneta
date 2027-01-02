# HCBScan: every feature

HCBScan is a public explorer for HCB (Hack Club's banking platform).

| | |
| --- | --- |
| Live | https://hcbscan.3kh0.net |
| Source | https://github.com/3kh0/hcbscan |
| Read at | commit `3144b7e` (dated 5 Dec 2026), 229 commits, 108 files |
| Licence | **GPL-3.0**. Do not copy its code into Moneta. |
| Stack | Nuxt 4 (Vue), Tailwind 4, Postgres, Redis (optional), Bun to build, Node to run. The README still mentions Supabase, which the running code no longer uses. |
| Checked live | 2 Jan 2027 |

Everything here comes from reading the source. Lines marked **(live)** were also checked on the running site.

Some features are about individual people (profiles, net worth, user rankings). They are listed because this is a record of the whole product. Moneta's rules rule them out: totals only, never individuals.

---

## 1. Pages

| Route | What it is |
| --- | --- |
| `/` | Redirects to `/app` **(live, 302)**. The code comment says the root is kept free for information pages "someday". |
| `/app` | Home |
| `/app/acts` | All recent activities |
| `/app/act/[id]` | One activity |
| `/app/org/[id]` | One organization |
| `/app/org/[id]/txns` | All transactions of one organization |
| `/app/txn/[id]` | One transaction |
| `/app/usr/[id]` | One user (about individuals: Moneta will not build this) |
| `/app/stats` | Network statistics |
| `/api/docs` | Interactive API documentation |
| anything else | "Page Not Found" with a link home. It is served with status **200**, not 404 **(live)**. |

The "Page Not Found" page comes from catch-all routes for one path segment (`/x` and `/app/x`). Going by the code, a deeper unknown path would get the framework's own error page instead.

The header has no navigation menu. Pages are reached through the logo (home), search, the footer and links inside pages.

### Home (`/app`)
- Three number cards, appearing one after another: **Total Balance**, **Activities (7 days)** with a percentage change and "from N" for the week before, and **Indexed Organizations**.
- The change is a whole percentage, green when up and red when down. It and "from N" are hidden when either week is zero or the change is zero. Missing numbers show as "-".
- "View Detailed Stats" link.
- **Recent Activities**: the latest 25. Re-fetches every 30 seconds and shows "Refreshing" with a spinner while it does. When the list changes, the whole block fades and slides (it is keyed by all the IDs together, so single rows do not animate). "View all →" goes to `/app/acts`.
- The first load is rendered on the server.
- The text says activities appear "in real-time". It is 30-second polling.

Live on 2 Jan 2027: 7,718 organizations, $5,258,184.60 total, 5,059 activities in 7 days against 6,742 the week before (−25%).

### Activity rows (home and all activities)
- Type icon, action label, shortened ID (first 6 and last 4 characters), relative time ("s/m/h ago", "Yesterday", "Nd ago", then a date), user with photo, organization with logo (hidden on narrow screens).
- The whole row opens the activity. "No activities found" when empty.

### All activities (`/app/acts`)
- 50 per page, page number kept in the URL (`?page=`). Browser back and forward work.
- Previous / Next with a "Page N" label, smooth scroll to the top, list dims while the next page loads.
- **Next** is never disabled, so you can page past the end into an empty list.
- Loaded by the browser, with a "Loading activities..." spinner.
- A note that only organizations with transparency mode on (and opted in to public listing) appear.

### Activity page (`/app/act/[id]`)
- Header: ID in a monospace font, action label, date.
- **Organization** card (logo, link).
- **Performed By** card (photo, name, "Admin" badge), only when there is a user.
- Grid: ID, Object, Action, Timestamp (raw value and local date).
- **HCB Goggles** panel (section 3).
- Loaded by the browser straight from HCB. Any failure says the activity does not exist.

### Organization page (`/app/org/[id]`)
- Loads live from the HCB API. If the request fails, it falls back to HCBScan's stored copy and shows a banner: the organization is private or no longer reachable, this is cached data. With no stored copy: "This organization does not exist."
- The cached view has only name, balance, slug, category and frozen state. It hides logo, users and transactions. The stored copy is looked up by ID only, so a slug address gets no fallback.
- **Frozen warning** with an estimated "frozen since" date.
- If the organization is not in HCBScan's database: an **"Index Organization"** button that adds it on the spot. Success or failure is reported in a browser alert box.
- Logo, name, "Frozen" badge.
- Cards: **Confirmed Balance**, **Total Received**.
- A grid with every field HCB returns, including ones HCB's own site does not surface: internal ID, object type, API link, URL slug (links to the HCB page), website, category, transparency flag, demo-mode flag, logo, donation header image, background image, raw / fee / incoming / total balances, created date, donation link. Empty fields are left out.
- **Public Message**, rendered from markdown with `marked`. Links broken over two lines are rejoined first.
- **Users** grid with photos and an "⚡ Admin" mark, or "No users found associated with this account". (about individuals: Moneta will not build this)
- The 25 most recent transactions, then "View all transactions".

### All transactions (`/app/org/[id]/txns`)
- 25 at a time with **infinite scroll**. It stops when a page comes back with fewer than 25.
- Counter "N transactions loaded" and an "End of transactions" marker.
- The logo links to the full-size image (new tab).
- No cached fallback: if HCB refuses, only an error banner shows.
- No filters, sorting, search or export.

### Transaction rows
- Icon and colour for money in, money out, or pending (the pending icon spins).
- Memo ("No memo" if blank), "Pending" badge, **"RECEIPT MISSING!"** badge.
- User photo and name, shortened ID, relative date, receipt count, comment count, signed coloured amount. Counts show only above zero, and the receipt count is hidden when a receipt is missing.
- The row opens the transaction. The user name inside it opens the user page instead.

### Transaction page (`/app/txn/[id]`)
- Header: ID, type, "Pending" or "Completed" badge.
- Cards: **Amount**, **Date** (formatted, plus the raw value), **Organization** (logo, name, balance, Frozen badge).
- Frozen warning with estimated date when the organization is frozen.
- **HCB Goggles** panel for the type-specific record, only when the transaction carries one.
- Grid: Memo, Organization, Receipts (with "Receipt Missing"), Comments count, Tags.
- The browser tab title is the transaction memo (or the ID).
- From the code, not checked in a browser: the organization lookup runs once, before the transaction has arrived, and is never repeated. That would leave the card showing only "View Organization", with no organization row, Frozen badge or warning.

### User page (`/app/usr/[id]`)
(about individuals: Moneta will not build this)
- Avatar and name (placeholder icon if none).
- **Net Worth**: the sum of the balances of every organization the person belongs to. This is organizations' money, not the person's.
- **User ID** with a click-to-copy button and a tick that shows for 2 seconds.
- **Total Activities** (the ones HCBScan has stored).
- Organizations grid with logo and balance, and a **sort menu**: balance high/low (high first by default), name A–Z/Z–A (only shown with more than one).
- Recent Activities table (ID, action, organization, time), 25 per page with Previous / Next. The page number is not in the URL. Hovering the time shows the date.
- Rendered on the server. An unknown ID says the user was not found.
- From the code: when the count is an exact multiple of 25, **Next** leads to an empty page with no Previous button.

### Network Stats (`/app/stats`)
- A note about how accurate the numbers are: indexed organizations only, indexing delays, quirks in the HCB API.
- Cards: Total Balance, Indexed Organizations, Activities (7d) with change.
- **Activity Volume**: bar chart of the last 30 days, bars grow in one after another, labels on hover, first and last dates underneath. Bars are scaled to the busiest day. The chart is hidden when there is no data.
- **Top Organizations by Balance** (10): rank, name, category, balance.
- **Most Active Orgs** (10, last 7 days).
- **Most Active Users** (10, last 7 days) with photos. (about individuals: Moneta will not build this)
- Rendered on the server.

---

## 2. Search

One bar in the header of every page.

- Press **`/`** anywhere to jump into it **(live)**. A small "/" hint sits in the box when it is not focused. The key is ignored while an input already has focus.
- Waits 300 ms after typing, then asks for 15 results per kind.
- Tabs: **All**, **Organizations**, **Users**, **Activities**. They are part of the help panel, so they are only visible while the box is empty; the chosen tab stays in force afterwards. From the code, clicking a tab also takes focus off the box, so the panel would close shortly after (not checked in a browser).
- Empty and focused, it shows a help panel listing what can be searched and the keys **(live)**. The list changes with the tab.
- Keys: **↑ / ↓** move, **Tab / Shift+Tab** cycle, **Enter** opens, **Escape** closes. Mouse hover also selects. The list scrolls to keep the selection visible, and the first result is pre-selected.
- The keys work only when there are results. Escape does not close the help panel or the "no results" message, and after Escape the list stays closed until the box is focused again.
- Clicking outside closes it. Opening a result clears the box.
- Spinner in the bar and a "Searching..." popup while loading.
- Under **All**, results are grouped under sticky headings.
- A "no results" message repeats the query and explains the three reasons: not indexed, does not exist, or a typo. A failed request is only logged to the console.
- Organization results: category badge, Frozen badge, slug, shortened ID, "added" date, balance.
- User results: avatar, number of organizations, shortened ID. (about individuals: Moneta will not build this)
- Activity results: type icon, label, ID, relative time, user, organization.
- The query is not kept in the URL, so a search cannot be linked to.
- From the code: on the **Activities** tab, pressing Enter opens the activity's organization, not the activity. Clicking is correct.

What the server really matches (case-insensitive, anywhere in the text):

| Kind | Fields |
| --- | --- |
| Organizations | name, slug, ID |
| Users | name, ID |
| Activities | ID, action key, user name, organization name |

The help panel also lists **Category** for organizations, but the query does not search it.

- "Action type" matches the raw key (`donation.paid`), not the label shown ("Donation received").
- Organization and user results have no ordering or relevance ranking. Activities are newest first.
- `%` and `_` in the query are not escaped, so they act as wildcards.

---

## 3. "HCB Goggles"

Panels that turn raw HCB records into plain language. The visitor's browser fetches them from HCB when the page opens. Each has a "Loading details..." spinner and shows the error text if the request fails.

**For activities:** one sentence per kind (card charge, donation, transfer, ACH transfer, invoice created, invoice paid, check, HCB fee, other), then Activity ID, a link to the transaction, memo, amount, date, Pending/Completed badge, and "View full details". When HCB returns no transaction for a card purchase, it says so and suggests the organization page. Other actions with no transaction get one sentence (who, what, which organization, when) and "No additional details are available".

**For transactions:** a summary sentence, then a grid.

| Type | Shown |
| --- | --- |
| Card charge | charge ID, amount, date, card owner with photo (links to their page), organization, card ID |
| Transfer (between organizations) | ID, amount, memo, date, status, organization |
| Donation | donor name or "anonymous", one-time or recurring, status, amount, date, organization |
| Invoice | sponsor, due date, status, amount, organization |
| Check | ID, organization, amount, date, status |
| ACH transfer | recipient, ID, organization, amount, date, status |
| HCB fee | called a fiscal sponsorship fee: ID, amount, date, status, organization |
| Wise and wire transfers | amount in the local currency and in USD, recipient, sender, date, status |
| anything else | "not yet supported", with a link to the raw API data |

For donations, invoices, checks, ACH, Wise and wire transfers, the record ID links to the record's API address. Names of card owners, donors, sponsors, recipients and senders are shown. (about individuals: Moneta will not build this)

### Activity types and labels

Most have their own icon and colour, with a grey lightning bolt for unknown keys (and for "Employee added", which has a label but no icon of its own). Unknown keys are shown with dots and underscores turned into spaces.

ACH transfer created / failed / rejected · Check deposited · Comment added / deleted / updated · Transfer initiated / rejected · Donation received · Employee added · Organization created · Check mailed / rejected · Invoice created / paid · Organizer invited · Card transaction · Expense approved · Reimbursement approved / submitted / review requested · Wire transfer created / failed / rejected · Wise transfer created / failed / rejected

The keys behind the labels:

| Keys | Icon, colour |
| --- | --- |
| `ach_transfer.create` / `.failed` / `.rejected` | bank; blue, red, red |
| `check_deposit.create` | document, green |
| `increase_check.create` / `.rejected` | envelope; blue, red |
| `comment.create` / `.update` / `.destroy` | speech bubble; blue, blue, red |
| `disbursement.create` / `.rejected` | arrows; orange, red |
| `donation.paid` | heart, green |
| `employee.create` | bolt, grey |
| `event.create` | building, green |
| `invoice.create` / `.paid` | document blue, dollar green |
| `organizer_position_invite.create` | person, blue |
| `raw_pending_stripe_transaction.create` | card, purple |
| `reimbursement_expense.approved`, `reimbursement_report.approved` | tick, green |
| `reimbursement_report.create` / `.review_requested` | clipboard blue, eye yellow |
| `wire.create` / `.failed` / `.rejected`, `wise_transfer.create` / `.failed` / `.rejected` | globe; blue, red, red |

The label list is copied in three places (site, Slack feed, Slack previews).

---

## 4. The things that are easy to miss

### The API docs page, with in-page testing (`/api/docs`) **(live)**
Built with [Scalar](https://github.com/scalar/scalar), loaded from jsDelivr (no pinned version), from `/api/v1/openapi.json`.

- Sidebar of all endpoints grouped by topic, plus a **Models** section.
- **Ctrl K** searches the docs.
- **Test Request** on every endpoint opens a client inside the page: edit query parameters and path values, add headers and cookies, press **Send** (or Ctrl+Enter), and read the real response.
- Code samples in Shell, Ruby, Node.js, PHP, Python and more.
- **Download OpenAPI Document**.
- Copy endpoint URL, copy as Markdown, "Open in", and copy-link anchors on sections.
- Light / dark switch, contact link and licence badge.
- Settings: theme "deepSpace", Scalar's own app button and AI agent are switched off, all groups open by default.
- The file is OpenAPI 3.1 with 12 paths in 7 groups. Its only server is production, so tests run from a local copy would hit the live site.
- Linked only from the footer (opens in a new tab).

### Footer
- About text (only public data from the HCB API is used, with a link to its docs) and disclaimer: not affiliated, "We will never ask for your login details".
- Links: official HCB, HCBScan API, GitHub, and a "Made with 💚 by" credit to the author's site.
- **Live status panel**: Organization Indexer, Activity Indexer, Backup Indexers. Read once when the page loads, with placeholder bars while loading. Online is a green dot with a ping animation, offline a still red dot. A missing row or a failed request reads as offline.
- On 2 Jan 2027 the status data had only the first two, so "Backup Indexers" reads as offline **(live)**. Nothing in this repository writes the status table.
- **Build commit hash** (first 7 characters of `SOURCE_COMMIT`, else "unknown") and "last built" time in relative form.

### Header
- Logo and name linking home.
- "**Not HCB**" link to the real HCB (new tab), so nobody mistakes it for the real bank. It is hidden on narrow screens, as is the site name.

### Small touches
- Page transitions (fade and slide) and a white top loading bar with a corner spinner on navigation (NProgress).
- Dark theme only.
- Respects "reduce motion": animations and transitions are cut to almost nothing.
- Layout adapts to phones: card grids stack, wide tables scroll sideways.
- Loading spinners with a text line on the detail pages, empty states for empty lists.
- Money is always written as US dollars; some dates are fixed US style, others follow the visitor's locale.
- `@nuxt/a11y` accessibility module. It is a development dependency, a checking tool rather than something visitors get. The search list has no ARIA roles, and chart values appear only on mouse hover.
- Error banner. The component can show an expandable **"Show Debug Info"**, but no page passes it any, so visitors never see it.
- Third-party HCB instances: change one base address in `app/utils/apiConfig.js`. This only moves the browser's requests. The crawlers, "Index Organization", the image proxy and the Slack code still use the official HCB address.

### Link previews and SEO
- Title, description, Open Graph and Twitter tags on every page, written from the data (organization name and balance, user name and organization count, transaction memo and amount).
- Organization pages use the organization's logo as the preview image, user pages a 512 px avatar.
- From the code: the organization, transaction list, transaction and activity pages fetch their data only in the browser. A preview tool or crawler that does not run scripts sees generic tags ("Organization - HCBScan" and the site image). User pages carry real data.
- The organization description says "raised" but the figure is the current balance.
- Defaults: site name "HCBScan", type website, a 512 × 512 preview image, Twitter card "summary", page language English.
- Theme colour `#09090b`.
- `robots.txt` allows everything. No sitemap and no `llms.txt` **(live)**.

### Analytics
- A script from `data.3kh0.net` loads on every page (deferred, with a preconnect). An opt-out is on the to-do list.

---

## 5. Public API (`/api/v1`) **(live)**

No key. **60 requests per minute per IP**, with `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers. Open CORS (`*`), GET and OPTIONS only.

| Endpoint | Returns | Parameters | Cache |
| --- | --- | --- | --- |
| `GET /orgs` | organizations | `page`, `per_page` (50, max 100), `sort` = balance / name / added, `order` = asc / desc, `category` | 5 min |
| `GET /orgs/{id}` | one organization | | 5 min |
| `GET /orgs/{id}/activities` | its activities | `page`, `per_page` | none |
| `GET /orgs/{id}/users` | its members (ID, name, avatar), not paginated | | 5 min |
| `GET /users/{id}` | profile, organizations with balances, net worth, activity count | | 5 min |
| `GET /users/{id}/activities` | their activities | `page`, `per_page` | none |
| `GET /activities` | global feed | `page`, `per_page`, `org_id`, `user_id`, `key`, `after`, `before` | none |
| `GET /search` | organizations, users, activities | `q` (required), `scope` = all / orgs / users / activities, `limit` (15, max 50) | none |
| `GET /stats` | organization count, total balance, activities this week and last | | 1 min |
| `GET /stats/detailed` | the above, top 10 by balance, 10 most active organizations and users, 30-day daily counts | | 1 min |
| `GET /leaderboard` | rankings | `type` = balance / active_orgs / active_users, `period` = 7d / 30d, `limit` (10, max 50) | 1 min |
| `GET /status` | version and indexer health | | 30 s |

The member, user and user ranking endpoints are about individuals: Moneta will not build these.

Success looks like `{ "ok": true, "data": ..., "meta": { "page", "per_page", "total", "has_more" } }`. `meta` is only on the paginated lists. Money is in integer cents.

- Error codes: `BAD_REQUEST`, `NOT_FOUND` (one organization, one user), `RATE_LIMITED` (429, the message says how many seconds to wait; no `Retry-After` header).
- Bad values fall back quietly: an unknown `sort` means balance, any `order` but `asc` means descending, an unknown `scope` means all, out-of-range page sizes are clamped. `category` must match exactly.
- `after` and `before` include the given time. They are not validated before reaching the database.
- The lists for an unknown organization or user ID are empty, not 404.
- Organization fields: `id`, `name`, `slug`, `category`, `balance_cents`, `added`, `frozen_at`. Search results drop the last two.
- Activity fields: `id`, `key`, `created_at`, `user` (ID, name, avatar), `organization` (ID, name, logo). Search results drop the images.
- Cache times are `Cache-Control` headers only (`public`, `max-age` and `s-maxage`). The server keeps no response cache.
- `/status` always says "operational"; the indexer flags are `service_1`, `service_2` and so on.

### Rate limiter details
- Fixed 60-second window. In Redis the window follows the clock minute; in memory it starts at the first request, and old entries are cleared once there are over 10,000.
- The IP is the first `X-Forwarded-For` value, else `X-Real-IP`, else one shared "unknown" bucket.
- OPTIONS requests are answered with 204 and not counted.

---

## 6. Internal endpoints (used by the site itself)

Not documented, no CORS headers, no cache headers.

| Endpoint | Job |
| --- | --- |
| `GET /api/activities` | feed (`page`, `limit` 50 default, 100 max), raw database rows |
| `GET /api/search` | search for the header bar (`q`, `scope`, `limit`) |
| `GET /api/stats`, `/api/stats/detailed` | home and stats pages |
| `GET /api/status` | footer dots |
| `GET /api/users/[id]`, `/activities` | user page (activities: 25 default, 100 max) |
| `GET /api/orgs/[id]/cached` | stored copy when HCB refuses (`found: false` if none) |
| `GET /api/orgs/[id]/indexed` | is it known, and frozen since when |
| `POST /api/index-org` | fetch one organization from HCB and store it, with its members (10 s timeout; errors 400, 404, 502, 504) |
| `GET /api/hcb-image/[id]` | image proxy |
| `GET /api/gravatar/[encoded]` | avatar proxy (address passed as base64url) |
| `POST /api/slack/events` | Slack link previews |

---

## 7. Slack (none of this is visible on the website)

### Link previews
Paste an HCBScan link in Slack and it expands into a card. Covers home (total balance, organization count), organization, organization transactions, user (organization count, net worth), transaction (memo, amount, organization, user, date, type) and activity (action, who, where, amount, memo, local time). Requests are checked by Slack signature with a 5-minute window.

- Needs `SLACK_BOT_TOKEN` and `SLACK_SIGNING_SECRET`; without both the endpoint answers 500.
- Answers Slack's URL verification, replies at once and builds the cards in the background, then posts them with `chat.unfurl`. Rejections and warnings are logged.
- Cards carry a thumbnail: site logo, organization logo, or person's photo. Transaction cards mark pending ones.
- Organization, transaction and activity cards are fetched live from HCB. If HCB refuses, there is no card (no cached fallback).
- The signature comparison is timing-safe.
- User cards are about individuals: Moneta will not build this.

### A live feed to a channel
Through a webhook (`SLACK_WEBHOOK_URL`, not mentioned in the README):
- every **new activity**, with who, where, local time and a "View on HCBScan" button; amount and memo when there is a transaction; organization logo, user photo and a "Powered by HCBScan" footer
- every **newly indexed organization**, with category, balance, logo and buttons to HCBScan and HCB
- an alert when an organization **becomes frozen**, with the same details and a caution line

Only the every-minute and hourly jobs send messages. An organization added by "Index Organization" or first seen frozen by the 5-minute job is never announced. A new organization that is already frozen gets only the "new organization" message. Messages go one by one, with no retry. From the code, a first run on an empty database would announce everything.

Text is escaped, and an invisible character after `@` stops a memo from pinging `@channel`. Links and images point at the production address, which is fixed in the code. Whether the production site has this switched on is unknown.

---

## 8. How the data is collected

| Job | How often | What it does |
| --- | --- | --- |
| `index-acts` | every minute | the newest 15 activities |
| `index-orgs` | hourly | every organization (100 per request, 0.5 s apart), members, frozen changes |
| `index-past-orgs` | every 5 minutes | the 50 longest un-refreshed organizations (older than 1 h, or never), 5 at a time, 1 s apart. Unreachable ones are pushed back 7 days and keep their cached data |
| `index-users` | manual | rebuilds memberships |

- Holds itself to 950 requests per 5 minutes (HCB allows 1,000), waits out one `429` (using `retry-after`, else 60 s), and names itself in the `User-Agent`. Browser requests add an `X-HCBScan` header.
- The limit covers the crawl jobs only, not "Index Organization", the image proxy or Slack previews.
- One failed page aborts the whole hourly run before anything is saved.
- Writes are upserts inside a database transaction. Nothing is ever deleted: an organization that leaves public view stays, with its last balance.
- Membership updates keep what this run did not refresh and drop what is gone. An organization that comes back with no members is skipped, so its old members stay.
- `utils/indexers/*.js` are old scripts that import a Supabase file no longer in the repo (and an API client that `apiConfig.js` no longer exports).
- Inference from the code, not observed: more than 15 activities within one minute would be partly missed.

### Database (4 tables)
- organizations: ID, name, slug, category, balance, "Added", "Frozen At" (no logo or member list)
- users: ID, name, avatar, organization list (JSON: ID, name, logo)
- activities: ID, key, time, user and organization with names and images, last updated
- status check: item number, online
- Indexes on organization name and slug, user name, and activity time, organization and user.
- Activity rows keep the names and images as they were when fetched.
- Connection pool of 10; queries time out after 10 s (120 s for the membership rebuild).

### Caching and images
- HCB images go through HCBScan. Copies are stored on disk with no expiry; browsers are told to keep them 7 days (`immutable`, with an ETag). If HCB refuses, the visitor is redirected to HCB.
- The image ID is checked against a safe character set. Resized HCB variants are replaced by the original file.
- The avatar proxy only accepts Gravatar addresses under `/avatar/`. It passes on Gravatar's caching headers and keeps no copy. The site also repairs avatar addresses whose query part arrived URL-encoded.
- Other images go through Nuxt Image, which resizes them for a fixed list of hosts.
- Rate limit counters live in Redis, or in memory if Redis is missing. From the code, there is no switch to memory if Redis drops after start-up.

---

## 9. Running it and project tooling

- `docker compose up` starts the app, Postgres 18 and Redis 7; the app connects with a limited database role.
- The schema file creates that role without a password while the compose file connects with one, so a fresh start would likely need the password set by hand (not tested).
- Compose details: app on port 3000, Postgres bound to localhost only, Redis capped at 64 MB, volumes for the database and the image cache. The Dockerfile builds with Bun and runs on Node 24.
- `DATABASE_URL` is required; `REDIS_URL`, `HCB_IMAGE_CACHE_DIR` and the Slack variables are optional. Deploy settings point to Coolify (`SOURCE_COMMIT`, `COOLIFY_FQDN`). The README still recommends Cloudflare Pages.
- A GitHub Action (on push, pull request and by hand) checks that the API routes and the OpenAPI file match (`validate:api`), then builds. The check works both ways and requires an operation ID, summary and responses for each. Dependabot is on, daily, for packages and Actions.
- Linting and formatting with oxlint and oxfmt. Neither runs in the Action, and there are no tests.
- `json2csv` and `dotenv` are listed as dependencies but nothing imports them, so there is no CSV export.

### Author's to-do list (`todo.txt`)
Card viewer page, caching, nicer action types, image proxy, analytics opt-out, animations, a public API for totals, HCB integrations. Several are already done.

---

## 10. Quirks worth knowing

Found while reading. Useful if Moneta ever compares numbers with HCBScan.

1. **"Added" is really "last refreshed".** Every refresh overwrites it, and unreachable organizations get a date 7 days in the future. It shows in search results, and `sort=added` sorts by it. From the code, a future date would show in search as a negative number of seconds "ago".
2. **"Frozen since" is when the crawler first saw the freeze**, not when HCB froze it. The page says it is an estimate. Unfreezing clears it.
3. **API errors do not match the documented shape.** The `{ ok: false, error }` object arrives nested under `data`, inside a framework error wrapper **(live)**.
4. The docs give `transaction.created` as an example activity key. No such key appears in the label list.
5. `leaderboard` is documented as requiring `type`, but defaults to `balance`. Any `period` other than `30d` means 7 days, and the sent text is echoed back.
6. On 2 Jan 2027 the top two balances added to $5.31M, more than the $5.26M total **(live)**. Negative balances elsewhere would explain it; not checked.
7. The 30-day chart data has no entry for a day with no activity. The window is rolling, so the oldest day is partial.
8. Totals and rankings include organizations that are no longer reachable, at their last stored balance. Their names and activities also stay searchable.
9. The "most active" lists group by ID and name (and photo, for users), so a rename or new photo during the week splits one entry into two.
10. In the cached organization view, Total Received and the fee, incoming and total balances have no value and would print as "$NaN" (from the code).
11. A frozen organization with no stored freeze date would be shown as frozen since 1970 on its page (from the code).

---

## 11. What this means for Moneta

Worth learning from: the `/` shortcut and keyboard search, the help panel inside search, plain-language explanations of records, visible status and build info, a documented public API with in-page testing, link previews, stored copies when a source goes private, and a self-imposed rate limit.

Do differently: no individual profiles or user rankings; never call HCB while a visitor loads a page (HCBScan's detail pages do, from the visitor's browser); label money actual / published / estimate with a source and date; render preview tags on the server.
