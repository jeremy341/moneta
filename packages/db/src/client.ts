import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

let pool: pg.Pool | undefined;

/** Created on first use, so the environment is loaded before it is read. */
export function db() {
  pool ??= new pg.Pool({
    connectionString: process.env.DATABASE_URL ?? "postgres://moneta:moneta@127.0.0.1:5433/moneta",
  });
  return drizzle(pool);
}

export async function closeDb() {
  await pool?.end();
  pool = undefined;
}
