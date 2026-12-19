// Downloads the streets, water, parks and buildings of the city centre, so the website can draw its own map.
import { mkdir, writeFile } from "node:fs/promises";

const BOX = { south: 56.141, west: 10.178, north: 56.172, east: 10.232 };
const P = (x: number, y: number) => `${x} ${y}`;
const POLY = `POLYGON((${P(BOX.west, BOX.south)},${P(BOX.east, BOX.south)},${P(BOX.east, BOX.north)},${P(BOX.west, BOX.north)},${P(BOX.west, BOX.south)}))`;
const PARTS: Record<string, string> = {
  streets: "?s k:highway ?kind .",
  water: "{ ?s k:natural ?kind . FILTER(?kind = \"water\") } UNION { ?s k:waterway ?kind . FILTER(?kind IN (\"river\", \"dock\")) } UNION { ?s k:natural ?kind . FILTER(?kind = \"coastline\") }",
  green: "{ ?s k:leisure ?kind . FILTER(?kind IN (\"park\", \"garden\")) } UNION { ?s k:landuse ?kind . FILTER(?kind IN (\"grass\", \"cemetery\", \"forest\")) }",
  buildings: "?s k:building ?kind .",
};
await mkdir("data/raw", { recursive: true });
await Promise.all(Object.entries(PARTS).filter(([name]) => !process.argv[2] || name === process.argv[2]).map(async ([name, where]) => {
  const query = `PREFIX k: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
SELECT DISTINCT ?s ?kind ?wkt ?name ?levels ?height WHERE { ${where} ?s geo:hasGeometry/geo:asWKT ?wkt . OPTIONAL { ?s k:name ?name } OPTIONAL { ?s k:building:levels ?levels } OPTIONAL { ?s k:height ?height }
FILTER geof:sfIntersects(?wkt, "${POLY}"^^geo:wktLiteral) }`;
  const r = await fetch("https://qlever.dev/api/osm-planet", { method: "POST", body: new URLSearchParams({ query }),
    headers: { "User-Agent": "open-data-script/1.0", Accept: "application/sparql-results+json" }, signal: AbortSignal.timeout(50_000) });
  if (!r.ok) return console.log(name, r.status, (await r.text()).slice(0, 300));
  const rows = (await r.json()).results.bindings.map((b: Record<string, { value: string }>) => ({ id: b.s.value.split("openstreetmap.org/")[1], kind: b.kind.value, wkt: b.wkt.value, name: b.name?.value, levels: b.levels?.value, height: b.height?.value }));
  await writeFile(`data/raw/map-${name}.json`, JSON.stringify(rows));
  console.log(name, rows.length);
}));
