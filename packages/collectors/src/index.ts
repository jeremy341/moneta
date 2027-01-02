// Import jobs, run by cron. `npm run collect` runs all of them; name some to run only those.
import { closeDb } from "@moneta/db";
import { importCatalog } from "./catalog.ts";
import { importEvents } from "./events.ts";
import { importFines } from "./fines.ts";
import { importHcb } from "./hcb.ts";
import { importLogged } from "./logged.ts";
import { importShips } from "./ships.ts";

// Order matters: ships and the catalog create the programs the others are matched to.
const jobs = { ships: importShips, catalog: importCatalog, events: importEvents, fines: importFines, hcb: importHcb, logged: importLogged };

const asked = process.argv.slice(2);
for (const name of asked) {
  if (!(name in jobs)) throw new Error(`Unknown source "${name}". Use: ${Object.keys(jobs).join(", ")}`);
}

for (const [name, job] of Object.entries(jobs)) {
  if (asked.length && !asked.includes(name)) continue;
  console.log(`${name}: reading`);
  try {
    console.log(`${name}: ${await job()}`);
  } catch (error) {
    // One source failing must not stop the others. Its old rows stay.
    console.error(`${name}: failed:`, error instanceof Error ? (error.cause ?? error.message) : error);
    process.exitCode = 1;
  }
}
await closeDb();
