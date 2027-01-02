# Moneta: UI decisions

Decided 2 January 2027.

## Layout

**Vercel's look with HCB Search's open layout.** Built with shadcn/ui and Bklit charts. This replaced a ledger layout and then a gold dashboard the same day; both were rejected, the second for looking AI-made. Dark theme only for now.

Later the same day: the second row of tabs was removed (too cluttered); HCB Search keeps one row of tabs, and HCBScan has none. A soft slate theme with panels was tried and dropped again: the look is pure black with hairlines and open numbers.

- From Vercel: black page, thin borders, underline tabs in the header, breadcrumb, Geist font, segmented controls.
- From HCB Search and HCBScan: large open numbers with their names beneath (no boxes), search on Ctrl K / ⌘K, transaction rows tinted green or red, a balance chart with money in and out below it.
- Avoid: rows of identical stat boxes, a subtitle on every panel, decorative accent colours.

| Page | What is on it |
|---|---|
| Home `/` | Search, four starting points (a program, a person, a ship, what is doing well), the last 30 days, totals, biggest programs |
| Programs `/programs` | Every program, search, sort |
| Program `/programs/<slug>` | One row of tabs: Overview, Activity, Projects, Countries, People, Money, Transactions. Related views are folded under a tab |
| Ships `/ships` | Search every ship, filter by program, country, year and hours, CSV export |
| People `/people` | Who has shipped the most, by program or country, and a page for each person |
| Countries `/countries` | Each country's ships, programs and top shippers |
| Performance `/performance` | Every program over 7, 30, 90 or 365 days at a glance |
| Rankings `/rankings` | Two tabs: People (everyone, by program, by country) and Programs, with a list to pick what to rank by |
| More | Compare, Stats, Feed, Movement, Timeline, Calculator, Shop, Data sources, About |

The header shows Programs to Rankings and puts the rest under More. Phones have one Menu with all of them. Ctrl K searches programs, countries, people and pages, and can send what you typed to the ship search.

- Tabs and views are plain links (`?tab=`), so each one can be shared and loads only its own data.
- Every money value keeps its label. The table with source and date is on the program's Money tab.
- A person's page shows what follows from the ships Ships publishes for them (totals, ranks, months, kinds of project), and nothing else about them. No photos are loaded from other sites; each person gets a mark of dots.
- shadcn components are rendered on the server and send no script. Only charts run in the browser.

## Logo and background

- Logo: a coin made of dots with an M lit on it (`components/Logo.astro`, `public/favicon.svg`). Moneta means coin.
- Background: a grid of dots that moves away from the pointer and ripples on click. Code in `lib/dots.ts`, plain canvas, about 4 KB of script.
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
