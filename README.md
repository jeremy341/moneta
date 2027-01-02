# moneta

Public analytics for every Hack Club YSWS program. Moneta remembers every dollar.

## What is there now

- A page for each program: activity, hours, people, countries, money from HCB and fines.
- People pages and a search over every ship, using only what Ships publishes.
- Countries, movement between programs, performance, rankings and side-by-side comparison.
- CSV downloads.

## Where hours come from

Hours come from the Ships API, which keeps one record for each time a project was approved. Later ships often never
reach it, most visibly on Stardance, so Stardance hours are marked "may be incomplete". Details and numbers are in
[docs/Moneta data sources.md](docs/Moneta%20data%20sources.md).


## Run it locally

Needs Node 22.23.4 or newer and Docker.

```sh
npm install
npm run db:up     # PostgreSQL on 127.0.0.1:5433
npm run db:push   # create the tables
npm run collect   # load data from Ships, the YSWS Catalog, Events and HCB
npm run dev       # website on http://localhost:4321
npm run api       # the API on its own, at http://localhost:3000/api/v1. The site serves it too, with docs at /api
```

| Folder | What is in it |
|---|---|
| `apps/web` | Astro website with Tailwind, shadcn/ui and Bklit charts |
| `apps/api` | Hono read-only API |
| `packages/db` | Tables, money formulas and the shared queries |
| `packages/collectors` | Import jobs |

## Data

No keys are needed. The first `npm run collect` takes about 45 minutes, mostly for HCB. Later runs read only the
HCB organizations and program timelines that changed. Run one source with `npm run collect -- ships` (also `catalog`,
`events`, `fines`, `hcb`, `logged`). Shipper totals are counted in memory.

- `SHIPS_API_KEY`: your own Ships key, which allows ten times as many requests.
- `HCB_FULL=1`: read every HCB ledger again. Each is read at least daily without it.
- `SHIPS_ACCEPT_SMALLER=1`: load a Ships export that has far fewer ships than are stored.
- Behind a proxy, set `NODE_USE_ENV_PROXY=1` so the collectors use `HTTPS_PROXY`.
- Run the `hcb` import at least once a day: HCB gives only today's balance, so the history is what was saved.

`npm test` and `npm run typecheck` check the code.
People pages keep what Ships publishes for each person (GitHub name, display name and their ships). Slack ids, emails
and transaction memos are not stored.

`logged` reads the time Fallout and Macondo log on their own sites. Stardance is read only when asked for, because it is
thousands of pages and the next `ships` run counts the approved time it finds. To read one project (Git Bash syntax):

```sh
STARDANCE_PROJECT=<id> LOGGED_SITE=stardance npm run collect -- logged
npm run collect -- ships
```
