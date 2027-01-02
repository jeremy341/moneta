# Moneta analytics ideas

What we can find out from each source, and from joining them. Numbers are from the local import of
2 January 2027. Shipper figures are approximate, and none of the patterns below proves a cause.

**Status:** **Built** is on the site now. **Ready** needs only data we already store. **Import** needs
new fields or calls from a source we already use. **Ask** needs a new source or a decision first.

## How the sources join

| Join on | Sources | What it unlocks |
|---|---|---|
| Program | Ships, YSWS Catalog, HCB, events, fines | Output, money, promises and activity on one page |
| Day or month | Ships, HCB, events | What happened before and after |
| Country | Ships only | The one demographic there is |
| Shipper (in memory only, counts stored) | Ships | Movement, retention, overlap |

The weak joins: HCB organizations and events are matched to programs **by name**, so some are missed. An HCB organization that is public but not in the directory is asked for by name.

## Read this before trusting a time chart

Ships gives the date a project was **approved**, not the date it was made, and approvals arrive in
batches:

- The busiest 5% of days hold **40%** of all approved ships.
- 9 December 2026 alone had **4,377**, 98% of them from one program.
- Wednesday looks like the busiest day (25%) mostly because of a few such batches.

Worth building: mark batch days on every time chart, and add a switch to leave them out. **Ready.**

Hours can be **low for projects shipped more than once**. Ships' public source shows one record
per approved row in Unified, with that row's hours, so an update that never reached Unified is not
in Ships either. People in Hack Club Slack have reported update hours not arriving. Treat any hours
figure, for a program or a person, as what Unified holds, not as everything that was approved.

## 1. Programs

| Question | Join | Chart | Status |
|---|---|---|---|
| What is rising, falling or getting money right now? | Ships + HCB + fines | Performance page and home page | Built |
| Who shipped the most hours, overall, per program, per country? | Ships | Short lists, GitHub name only | Built |
| Which programs keep newcomers? | Ships | Ranking | Built |
| Where do shippers go next? | Ships | From-to grid, biggest moves | Built |
| Which programs share shippers? | Ships | Overlap table | Built |
| How fast does a program burn out? Share of its ships in the first 90 days | Ships | Share on each Activity tab (built), decay curve per program | Ready |
| Which programs are alike? Compare topic, country and hours mix | Ships | "Similar programs" on each program page | Built |
| Does a big launch pull shippers from running programs? | Ships | Lines around the launch month | Ready |
| Does a program reach new countries or the same ones again? | Ships | Newcomers by country per program | Ready |
| How long does a program take from opening to first approval? | Catalog + Ships | Dot plot | Ready, but only 9 programs have both dates |

## 2. Shippers and countries

| Question | Join | Chart | Status |
|---|---|---|---|
| What do shippers in one country join, build and try next? | Ships | Country page, country grids | Built |
| Which country likes a program more than elsewhere? | Ships | Lift table | Built |
| Which countries are growing? | Ships | Newcomers per quarter grid | Built |
| Do newcomers come back? By first program, topic, project size | Ships | Cohort grid, retention bars | Built |
| Do second projects get bigger? Hours on a first ship against later ones | Ships | Paired bars | Ready (needs a collector change only) |
| Do people change what they build? First topic against later topic | Ships | From-to grid of topics | Ready (needs a collector change only) |

## 3. Projects

| Question | Join | Chart | Status |
|---|---|---|---|
| What gets built, and how is that changing? | Ships | Topic lines | Built |
| Where are demos hosted? | Ships | Bars | Built |
| Which programs make projects people star? | Ships | Star distribution | Built |
| How many projects are shipped to more than one program? | Ships (`canonical_code_url`) | One total per program pair | Import. Can read as double-dipping, so totals only and neutral wording |
| Are demo links still online a year later? | Ships + the demo sites | Share still online | Ask: tens of thousands of requests to other people's sites |
| Do projects keep getting commits after the program? | Ships + GitHub | Share still active | Ask: new source, rate limits |

## 4. Money

| Question | Join | Chart | Status |
|---|---|---|---|
| Raised, spent and left per program | HCB | Tables and lines | Built |
| What money is spent on | HCB | Spending breakdown | Built |
| Who funds whom | HCB transfers | Flow diagram | Built |
| Cost per approved hour | HCB + Ships | Ranking | Built |
| How long after the work does the money leave? | HCB + Ships | Payout lag | Built |
| How much was received before the first ship? | HCB + Ships | Money stats (built), timeline per program | Built |
| Money still in accounts of ended programs | HCB + Catalog | Money stats | Built. Careful wording: a balance can be owed |
| Fees paid to HCB | HCB | Money stats | Built |
| Do paid hours match approved hours? | HCB + Ships | Actual against estimate | Ready. Only where the org is clearly one program |
| Balance history | HCB | Line | Built: saved on every import, so run it daily |
| What $8.50 an hour buys in each country | Ships + World Bank PPP | Map or bars | Ask: new source |

## 5. Events and time

| Question | Join | Chart | Status |
|---|---|---|---|
| Ships before and after one event | Events + Ships | Per program | Built |
| Do events raise output overall? | Events + Ships | All events averaged | Ready, see the note below |
| Is there a rush before deadlines? | Catalog + Ships | Days to deadline | Not possible yet: no submission date |
| Which months and holidays are busy? | Ships | Year-over-year calendar | Ready, after batch days can be left out |
| Do local hackathons lead to ships nearby? | Hackathons API + Ships country | Before and after per country | Ask: new source, credit required |

A first pass on events: across 66 events, the 14 days after had a median **1.38x** the ships of the
14 days before, and 39 of the 66 went up. **Do not publish this yet.** Many events sit near a
program's launch, when output rises anyway, and batch days can swing either window.

## 6. Program history and rules

| Question | Join | Chart | Status |
|---|---|---|---|
| Fines by program, and against its size | Ships fines + Ships | Table, dot plot | Program tab built; against size is Ready |
| How did a program's rate or shop change? | Wayback or program sites | Step line | Ask: entered by hand or new source |
| When were dates and rules changed? | YSWS Catalog git history | Change log per program | Ask: new source (GitHub) |

## 7. Data other people could use

- **Already shipped?** Paste a repo link and see if it is in Ships (`/ships/lookup`). **Import**, and it
  must run from our stored data, not from a visitor request.
- **Program starter kit:** for a new organizer, the typical size, cost, countries and retention of
  programs like theirs. **Ready.**
- **Weekly digest:** biggest movers, new programs, new countries. Drafted for a person to post. **Ready.**
- **CSV, API and MCP** over every total on the site. CSV is built; API and MCP are in the spec.

## Found so far

| Finding | Number |
|---|---|
| Shippers who only ever joined one program | 71% (16,045 of 22,505) |
| Share of a program's ships in its first 90 days (median, 36 older programs with 100+ ships) | 62% |
| Biggest move between two programs | Boba Drops to Swirl, 145 shippers |
| Newcomers most often kept (50 or more) | TerminalCraft, 64% |
| Kept after a first ship of 10 hours or more, against under 3 hours | 39% against 21% (older programs skew this) |
| Fastest growing country by new shippers, latest quarter | Uzbekistan, 5 to 26 |
| Longest projects (countries with 500+ ships) | Italy 16.8 h per ship, Poland 15.9 h |
| Ships with no GitHub stars | 83% |
| Ships without a demo link | 2% |
| Fines ledger | 473 lines, 114 programs, $48,878 |

## Checked and not available

- **Review speed.** `created_at` is when Ships first saw a ship, not when it was submitted.
- **Press and social mentions.** `/ships/{id}/mentions` works only for your own ships.
- **Sign-ups, YouTube views, Hackatime hours per program.** No public source we use gives them.

## Do not build

- Money, or anything else from outside Ships, next to a person's name.
- Groups under 5 people.
- Anything that points to a person through a project, repo or organization name.
- "This caused that" wording for any before-and-after chart.

## Suggested order

1. Batch-day markers, because every time chart depends on them.
2. A decay curve for each program.
3. Run the HCB import at least daily, because each day's balance is saved only then.
