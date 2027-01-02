// Country names, regions and map shapes. Runs on the server only.
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlas from "world-atlas/countries-110m.json" with { type: "json" };
import list from "world-countries";
import { OTHER, SERIES } from "./palette";

const byCode = new Map(list.map((c) => [c.cca2, c]));

/** Region order is the colour order, so a region keeps its colour on every chart. */
export const REGIONS = [
  { name: "Asia", color: SERIES[0] },
  { name: "North America", color: SERIES[1] },
  { name: "Europe", color: SERIES[2] },
  { name: "Africa", color: SERIES[3] },
  { name: "South America and Oceania", color: SERIES[4] },
  { name: "Unknown or small", color: OTHER },
] as const;

export function regionOf(code: string): (typeof REGIONS)[number]["name"] {
  const country = byCode.get(code);
  if (!country) return "Unknown or small";
  if (country.region === "Americas") {
    return country.subregion === "South America" ? "South America and Oceania" : "North America";
  }
  if (country.region === "Oceania") return "South America and Oceania";
  if (country.region === "Asia" || country.region === "Europe" || country.region === "Africa") return country.region;
  return "Unknown or small";
}

export function countryName(code: string) {
  if (code === "ZZ") return "Other countries";
  if (code === "??") return "Unknown";
  return byCode.get(code)?.name.common ?? code;
}

const topology = atlas as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
// Antarctica has no ships and takes a fifth of the map.
const shapes = feature(topology, topology.objects.countries).features.filter((f) => f.id !== "010");

export const MAP = { width: 960, height: 460 };
const projection = geoNaturalEarth1().fitSize([MAP.width, MAP.height], { type: "FeatureCollection", features: shapes });
const path = geoPath(projection).digits(1);
const byNumber = new Map(list.map((c) => [c.ccn3, c.cca2]));
// The atlas has no number for Kosovo.
const codeOf = (id: unknown, name: string) => byNumber.get(String(id)) ?? (name === "Kosovo" ? "XK" : undefined);

export const MAP_SHAPES = shapes.map((f) => ({ code: codeOf(f.id, f.properties.name), d: path(f)! }));

const drawn = new Set(MAP_SHAPES.map((s) => s.code));

/** Countries too small for the map are drawn as dots. */
export function mapDot(code: string) {
  const country = byCode.get(code);
  if (!country || drawn.has(code)) return null;
  const [lat, lng] = country.latlng;
  const point = projection([lng!, lat!]);
  return point ? { x: point[0], y: point[1] } : null;
}
