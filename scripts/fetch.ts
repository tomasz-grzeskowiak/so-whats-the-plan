// Downloads places (OpenStreetMap, through the QLever service of the University of Freiburg)
// and travel descriptions (Wikivoyage) for one city into data/raw.
import { writeFile } from "node:fs/promises";

const UA = { "User-Agent": "open-data-script/1.0" };
// The box holds Aarhus with the beaches and woods around it.
const CITY = { wikivoyage: "Aarhus", south: 56.06, west: 10.05, north: 56.26, east: 10.32 };

// Which places are downloaded: OpenStreetMap key -> values.
const KINDS: Record<string, string[]> = {
  amenity: ["restaurant", "cafe", "bar", "pub", "nightclub", "biergarten", "fast_food", "food_court", "ice_cream",
    "theatre", "cinema", "arts_centre", "library", "marketplace", "planetarium", "music_venue", "concert_hall"],
  shop: ["bakery", "pastry"],
  tourism: ["museum", "gallery", "attraction", "viewpoint", "zoo", "aquarium", "theme_park"],
  leisure: ["park", "garden", "playground", "bowling_alley", "escape_game", "miniature_golf", "amusement_arcade",
    "ice_rink", "water_park", "swimming_pool", "sports_centre", "trampoline_park", "nature_reserve", "indoor_play", "dance"],
  natural: ["beach"],
  place: ["square"],
};

const PREFIXES = `PREFIX k: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>`;
const BOX = `POLYGON((${CITY.west} ${CITY.south},${CITY.east} ${CITY.south},${CITY.east} ${CITY.north},${CITY.west} ${CITY.north},${CITY.west} ${CITY.south}))`;

async function osmKey(key: string, values: string[]) {
  const query = `${PREFIXES}
SELECT ?s ?p ?o ?point WHERE {
  { SELECT ?s (geof:centroid(?shape) AS ?point) WHERE {
    VALUES ?v { ${values.map((v) => `"${v}"`).join(" ")} }
    ?s k:${key} ?v ; geo:hasGeometry/geo:asWKT ?shape .
    FILTER geof:sfIntersects(?shape, "${BOX}"^^geo:wktLiteral)
  } }
  ?s k:name ?name ; ?p ?o .
}`;
  const r = await fetch("https://qlever.dev/api/osm-planet", {
    method: "POST", headers: { ...UA, Accept: "application/sparql-results+json" },
    body: new URLSearchParams({ query }), signal: AbortSignal.timeout(50_000),
  });
  if (!r.ok) throw new Error(`${key}: QLever answered ${r.status}: ${(await r.text()).slice(0, 400)}`);
  return (await r.json()).results.bindings as Record<"s" | "p" | "o" | "point", { value: string }>[];
}

async function osm() {
  const places = new Map<string, { id: string; lat: number; lon: number; edited?: string; tags: Record<string, string> }>();
  const parts = await Promise.all(Object.entries(KINDS).map(([k, v]) => osmKey(k, v)));
  for (const b of parts.flat()) {
    const id = b.s.value.replace("https://www.openstreetmap.org/", "");
    let place = places.get(id);
    if (!place) {
      const [lon, lat] = b.point.value.match(/-?\d+\.?\d*/g)!.map(Number);
      places.set(id, (place = { id, lat, lon, tags: {} }));
    }
    const tag = b.p.value.split("/wiki/Key:")[1];
    if (tag) place.tags[tag] = b.o.value;
    else if (b.p.value.endsWith("/meta/timestamp")) place.edited = b.o.value.slice(0, 10);
  }
  const list = [...places.values()].sort((a, b) => a.id.localeCompare(b.id));
  await writeFile("data/raw/osm.json", JSON.stringify({ downloaded: new Date().toISOString().slice(0, 10), places: list }, null, 1));
  console.log(`OpenStreetMap: ${list.length} places`);
}

async function wikivoyage() {
  const u = `https://en.wikivoyage.org/w/api.php?action=parse&page=${CITY.wikivoyage}&prop=wikitext|revid&format=json&formatversion=2`;
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`Wikivoyage answered ${r.status}`);
  const j = await r.json();
  await writeFile("data/raw/wikivoyage.json", JSON.stringify(j.parse));
  console.log(`Wikivoyage: ${j.parse.wikitext.length} characters, revision ${j.parse.revid}`);
}

await Promise.all([osm(), wikivoyage()]);
