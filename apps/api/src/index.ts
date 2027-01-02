// Public read-only API. Reads only from our database, never from outside services.
import { serve } from "@hono/node-server";
import { getProgram, listPrograms } from "@moneta/db";
import { Hono } from "hono";

const app = new Hono();

app.get("/health", (c) => c.json({ ok: true }));

app.get("/programs", async (c) => c.json({ programs: await listPrograms() }));

app.get("/programs/:slug", async (c) => {
  const program = await getProgram(c.req.param("slug"));
  return program ? c.json(program) : c.json({ error: "not found" }, 404);
});

const port = Number(process.env.API_PORT ?? 3000);
serve({ fetch: app.fetch, port, hostname: process.env.API_HOST ?? "127.0.0.1" }, () => {
  console.log(`API on http://localhost:${port}`);
});
