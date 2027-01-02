// Serves the API on its own. The website also serves it, under the same paths.
import { serve, type HttpBindings } from "@hono/node-server";
import { app } from "./app.ts";

const port = Number(process.env.API_PORT ?? 3000);
serve(
  {
    // The limits count by the address of the connection.
    fetch: (request, env) => app.fetch(request, { ip: (env as HttpBindings).incoming.socket.remoteAddress }),
    port,
    hostname: process.env.API_HOST ?? "127.0.0.1",
  },
  () => console.log(`API on http://localhost:${port}/api/v1`),
);
