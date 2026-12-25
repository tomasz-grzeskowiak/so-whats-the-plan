// Joins OpenStreetMap and Wikivoyage into data/places.json: one record per place, with the source of every fact.
import { readFile, writeFile } from "node:fs/promises";
import { hoursFromText } from "../src/hours-text.ts";

type Osm = { id: string; lat: number; lon: number; edited?: string; tags: Record<string, string> };
const { places: osm, downloaded } = JSON.parse(await readFile("data/raw/osm.json", "utf8")) as { places: Osm[]; downloaded: string };
const wiki = JSON.parse(await readFile("data/raw/wikivoyage.json", "utf8")).wikitext as string;

// ── Wikivoyage listings ──
type Listing = Record<string, string> & { kind: string; section: string };
function listings(text: string): Listing[] {
  const out: Listing[] = []; let section = "";
  for (const m of text.matchAll(/^(==+)\s*(.*?)\s*\1\s*$|\{\{\s*(see|do|eat|drink)\b/gm)) {
    if (m[1]) { section = m[1].length === 2 ? m[2] : `${section.split(" / ")[0]} / ${m[2]}`; continue; }
    let depth = 0, i = m.index!, link = 0, field = ""; const fields: string[] = [];
    for (; i < text.length; i++) {
      const two = text.slice(i, i + 2);
      if (two === "{{") { if (depth++) field += two; i++; continue; }
      if (two === "}}") { i++; if (!--depth) break; field += two; continue; }
      if (two === "[[") link++; if (two === "]]") link--;
      if (text[i] === "|" && depth === 1 && !link) { fields.push(field); field = ""; } else field += text[i];
    }
    fields.push(field);
    const l = { kind: m[3], section } as Listing;
    for (const f of fields.slice(1)) { const k = f.indexOf("="); if (k > 0) l[f.slice(0, k).trim()] = f.slice(k + 1).trim(); }
    out.push(l);
  }
  return out;
}
const plain = (s = "") => s.replace(/\{\{DKK\|([^}]*)\}\}/g, "kr $1").replace(/\{\{(?:marker|[^|}]*)\|([^}]*)\}\}/g, (_, x) => /name=([^|]*)/.exec(x)?.[1] ?? x.split("|")[0])
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[\S+ ([^\]]*)\]/g, "$1").replace(/'{2,}/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.hypot((a.lat - b.lat) * 111_320, (a.lon - b.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180));
const words = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f']/g, "").replace(/ø/g, "o").replace(/æ/g, "ae")
  .split(/[^a-z0-9]+/).filter((w) => w && !["restaurant", "cafe", "bar", "aarhus", "the", "museum", "pub", "i", "c", "og"].includes(w)));
const alike = (a: string, b: string) => {
  const x = words(a), y = words(b); if (!x.size || !y.size) return a.toLowerCase() === b.toLowerCase() ? 1 : 0;
  return [...x].filter((w) => y.has(w)).length / Math.min(x.size, y.size);
};

const kindOf = (t: Record<string, string>) => t.amenity === "cafe" && t.tourism === "viewpoint" ? "viewpoint_cafe"
  : t.tourism && t.tourism !== "hotel" ? t.tourism : t.leisure ?? t.amenity ?? t.shop ?? t.natural ?? t.place;

const places = osm.map((p) => ({
  id: p.id, name: p.tags.name, lat: p.lat, lon: p.lon, kind: kindOf(p.tags), edited: p.edited, tags: p.tags,
  hours: (p.tags.opening_hours ?? null) as string | null, hoursFrom: p.tags.opening_hours ? "OpenStreetMap" : null as string | null,
  website: (p.tags.website ?? p.tags["contact:website"] ?? null) as string | null,
  guide: null as null | { section: string; text: string; price: string; hoursText: string; hours: string | null; edited: string; name: string },
}));

const all = listings(wiki); let matched = 0; const added: string[] = [], lost: string[] = [];
for (const l of all) {
  const name = plain(l.name); const at = { lat: Number(l.lat), lon: Number(l.long) };
  if (/Festivals|Guided tours|Boating|Horse/.test(l.section)) continue; // these run on fixed dates or by booking
  const guide = { section: l.section, text: plain(l.content), price: plain(l.price), hoursText: plain(l.hours), hours: hoursFromText(plain(l.hours)), edited: l.lastedit ?? "", name };
  if (!name || !at.lat) { lost.push(name); continue; }
  const aliases = [name, plain(l.alt)].filter(Boolean);
  const nameOf = (p: (typeof places)[0]) => [p.name, p.tags["name:en"], p.tags.alt_name].filter(Boolean);
  const same = l.wikidata && places.find((p) => p.tags.wikidata === l.wikidata && !p.guide);
  const library = name === "Dokk1" && places.find((p) => p.name === "Aarhus Hovedbibliotek");
  // a beach or a museum is never the kiosk next to it
  const FOOD = ["restaurant", "cafe", "bar", "pub", "fast_food", "bakery", "pastry", "ice_cream", "nightclub", "food_court"];
  const sort = (p: (typeof places)[0]) => !["see", "do"].includes(l.kind) || !FOOD.includes(p.kind);
  const best = same || library || places.filter((p) => metres(p, at) < 200 && !p.guide && sort(p)).map((p) => ({ p, s: Math.max(...nameOf(p).flatMap((x) => aliases.map((y) => alike(x, y)))) - metres(p, at) / 2000 }))
    .filter((x) => x.s > 0.4).sort((a, b) => b.s - a.s)[0]?.p;
  if (best) { best.guide = guide; best.website ??= l.url || null; if (!best.hours && guide.hours) { best.hours = guide.hours; best.hoursFrom = "Wikivoyage"; } matched++; }
  else {
    const kind = l.kind === "eat" ? (/Caf/.test(l.section) ? "cafe" : /Baker/.test(l.section) ? "bakery" : "restaurant") : l.kind === "drink" ? "bar"
      : /Museums/.test(l.section) ? "museum" : /Green/.test(l.section) ? "park" : /Beach/.test(l.section) ? "beach" : /Cinema/.test(l.section) ? "cinema"
      : /Theatre/.test(l.section) ? "theatre" : /music/.test(l.section) ? "music_venue" : "other";
    places.push({ id: `wikivoyage/${name}`, name, lat: at.lat, lon: at.lon, kind, edited: guide.edited, tags: {}, hours: guide.hours, hoursFrom: guide.hours ? "Wikivoyage" : null, website: l.url || null, guide });
    added.push(`${name} (${kind})`);
  }
}
// only the tags the program uses; phone numbers and e-mail addresses stay out of the repository
const KEEP = ["cuisine", "sport", "brand", "brand:wikidata", "indoor_seating", "takeaway", "cafe", "description", "wheelchair", "wikidata"];
for (const p of places) p.tags = Object.fromEntries(Object.entries(p.tags).filter(([k]) => KEEP.includes(k)));
await writeFile("data/places.json", JSON.stringify({ downloaded, places }, null, 1));
// places for the lists on the website, with the few tags that say what they are
const TAGS = ["sport", "artwork_type", "artist_name", "memorial", "start_date", "description", "description:en", "religion", "wheelchair"];
const more = (JSON.parse(await readFile("data/raw/more.json", "utf8")).places as Osm[]).filter((p) => !p.tags.end_date && !places.some((q) => q.id === p.id) && p.tags.tourism !== "attraction" && p.tags.amenity !== "bench").map((p) => {
  const t = p.tags, art = ["sculpture", "statue", "bust", "mural", "street_art", "installation"].find((k) => t.artwork_type?.includes(k));
  const kind = t.tourism === "artwork" ? art ?? "artwork" : t.amenity === "fountain" ? "fountain" : t.memorial === "statue" || t.memorial === "bust" ? t.memorial : t.historic === "memorial" || t.historic === "monument" ? "memorial" : t.leisure === "fitness_centre" ? "fitness_centre" : t.amenity === "public_bath" ? "bath" : t.amenity === "place_of_worship" ? "place_of_worship" : t.historic === "ship" ? "sight" : t.historic ?? t.shop;
  return { id: p.id, name: t.name, lat: p.lat, lon: p.lon, kind, edited: p.edited, tags: Object.fromEntries(Object.entries(t).filter(([k]) => TAGS.includes(k))), hours: t.opening_hours ?? null, hoursFrom: t.opening_hours ? "OpenStreetMap" : null, website: t.website ?? t["contact:website"] ?? null, guide: null };
});
await writeFile("data/more.json", JSON.stringify(more, null, 1));
console.log({ more: more.length, places: places.length, listings: all.length, matched, added: added.length, withoutPosition: lost.length, withHours: places.filter((p) => p.hours).length,
  hoursOnlyFromGuide: places.filter((p) => p.hoursFrom === "Wikivoyage").length, guideHoursRead: places.filter((p) => p.guide?.hours).length });
console.log("Added:", added.join(", "));
