// The site's CSV downloads share the API's download limit, so they are not a way around it.
import { downloads, refusal, visitor } from "@moneta/api/limit";
import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (context, next) => {
  // The route, not the address as typed, so another spelling of the address changes nothing.
  if (!context.routePattern.startsWith("/export/")) return next();
  const count = downloads(visitor(context.request.headers.get("x-forwarded-for"), context.clientAddress));
  if (!count.allowed) return Response.json(refusal(count.reset), { status: 429, headers: count.headers });
  const response = await next();
  for (const [name, value] of Object.entries(count.headers)) response.headers.set(name, value);
  return response;
});
