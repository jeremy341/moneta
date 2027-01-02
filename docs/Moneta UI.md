# Moneta: UI decisions

Decided 2 January 2027.

## Layout

**Vercel's look with HCB Search's open layout.** Built with shadcn/ui and Bklit charts. This replaced a ledger layout and then a gold dashboard the same day; both were rejected, the second for looking AI-made. Dark theme only for now.

- From Vercel: black page, thin borders, underline tabs in the header, breadcrumb, Geist font, segmented controls.
- From HCB Search and HCBScan: large open numbers with their names beneath (no boxes), search on Ctrl K / ⌘K, transaction rows tinted green or red, a balance chart with money in and out below it.
- Avoid: rows of identical stat boxes, a subtitle on every panel, decorative accent colours.

| Page | What is on it |
|---|---|
| Home `/` | Dot lettering, big search with suggestions, totals, latest money movement, most shipped, latest events |
| Programs `/programs` | All, Live, Ended, plus search |
| Program `/programs/<slug>` | Own header tabs: Overview, Money, Activity, Transactions, Rates and shop, History |
| Feed `/feed` | Every transaction, filtered by direction, program and category, 25 per page, CSV export |
| Rankings `/rankings` | Best rate, Cost per hour, Cost per ship, Most ships, Most hours, Longest |
| Compare `/compare` | Two programs side by side |
| Shop `/shop` | The same item across programs, fewest hours marked |
| Timeline `/timeline` | When each program ran, with events |
| Stats `/stats` | Activity, Money, Programs (the earlier dashboard) |
| Calculator `/calculator` | Budget and payout estimate for a planned program, with the closest programs |
| About `/about` | Labels and formulas, what is left out, data sources, CSV and API |

- Tabs and views are plain links (`?tab=`), so each one can be shared and loads only its own data.
- Every money value keeps its label. The table with source and date is on the program's Money tab.
- Totals and programs only. No pages, lists or rankings of people.
- shadcn components are rendered on the server and send no script. Only charts run in the browser.

## Logo and background

- Logo: an M lit on a 5 × 5 grid of dots (`components/Logo.astro`, `public/favicon.svg`). Two other options were offered: an M made of chart bars, and a coin with an M.
- Background: a grid of dots that moves away from the pointer and ripples on click. The homepage spells MONETA with the same dots. Code in `lib/dots.ts`, plain canvas, about 4 KB of script.
- It stops drawing when nothing moves. With reduced motion, dots change colour but do not move.

## Colours

The values live in `apps/web/src/styles/global.css`.

| Role | Value | Use |
|---|---|---|
| Background | `#000000` | Page |
| Card | `#0a0a0a` | Panels |
| Border | `#222222` | Lines and card edges |
| Text | `#ededed` | Text |
| Muted | `#8f8f8f` | Secondary text |
| Blue | `#52a8ff` | The one chart colour |
| In | `#4ac26b`, row `#0b1a10` | Money coming in |
| Out | `#f75f63`, row `#1c0d0e` | Money going out |

Compare uses blue for the first program and near-white for the second. Green and red mean money direction and nothing else.

## What the references use

Measured from their home pages on 2 January 2027.

| Role | HCBScan | HCB Search |
|---|---|---|
| Background | `#09090b` | `#131518` |
| Surface | `#18181b` | `#1b1e23` |
| Border | `#404046` at 50% | `#3d444d`, `#2b3037` |
| Text | `#fafafa` | `#e3e6ea` |
| Muted text | `#71717b`, `#9f9fa9` | `#9ba5b0` |
| Accents | green `#00c950`, purple `#c27aff` | lavender `#d7baff`, money-in green `#4ac26b` |

## Charts

- Solid means actual or published. Hatched means estimate.
- No pie charts and no two y-axes.
- Simple bar lists: plain HTML and CSS.
- Everything else: Bklit (`apps/web/src/components/charts/`, our wrappers in `components/viz/`). Weekly bars, balance area, rate step line, money flow (Sankey).
- The money map is not built yet. It should start from one program.

Page weight, measured on the production build on 2 January 2027 (JavaScript and CSS, gzipped):

| Page | Size |
|---|---|
| Home or feed (no charts) | 12 KB |
| Stats or program overview | about 185 KB |
| Program money tab | about 206 KB |

Most of it is React and Motion, which Bklit needs. The server does not compress by itself, so the reverse proxy must.

## Reference repos

| Project | Repo | Site | License |
|---|---|---|---|
| HCBScan (Rowan / 3kh0) | https://github.com/3kh0/hcbscan | https://hcbscan.3kh0.net | GPL-3.0 |
| HCB Search (Miggy) | https://github.com/ImShyMike/hcbsearch | https://hcbsearch.shymike.dev | None listed on GitHub |

Do not copy code from either. With no license listed, HCB Search's code is all rights reserved by default.

Also used or looked at: Bklit charts (https://github.com/bklit/bklit-ui, MIT), shadcn/ui, and Hack Club's Orchard (https://github.com/hackclub/orchard, AGPL-3.0), which was considered for the look and not chosen.
