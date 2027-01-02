// The public API, served by the website. The routes are in apps/api.
import { app } from "@moneta/api";
import type { APIRoute } from "astro";

export const prerender = false;
export const ALL: APIRoute = ({ request, clientAddress }) => app.fetch(request, { ip: clientAddress });
