# moneta
The unifed platform for analyzing ysws


## Run it locally

Needs Node 22.23.4 or newer and Docker.

```sh
npm install
npm run db:up     # PostgreSQL on 127.0.0.1:5433
npm run db:push   # create the tables
npm run db:seed   # one made-up sample program
npm run dev       # website on http://localhost:4321
npm run api       # API on http://localhost:3000
```

| Folder | What is in it |
|---|---|
| `apps/web` | Astro website with Tailwind, shadcn/ui and Bklit charts |
| `apps/api` | Hono read-only API |
| `packages/db` | Tables, money formulas and the shared queries |
| `packages/collectors` | Import jobs (none yet) |
