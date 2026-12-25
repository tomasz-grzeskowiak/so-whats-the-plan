// Makes site/data/city.json: the places the planner can use, the map (1 unit = 1 metre) and the streets for walking.
import { readFile, writeFile } from "node:fs/promises";
import { kindOf, labelOf, listOf, openAir, stayOf } from "../src/kinds.ts";
import { joinPlaces } from "../src/places.ts";
import { MAX_WALK, rate, type Budget, type Occasion, type Place, type Role } from "../src/planner.ts";
import { walker, type Point, type Streets } from "../src/streets.ts";

const json = async (f: string) => JSON.parse(await readFile(f, "utf8"));
const BOX = { south: 56.141, west: 10.178, north: 56.172, east: 10.232 }; // the same as in fetch-map.ts
const KX = 111_320 * Math.cos((56.156 * Math.PI) / 180), KY = 111_320;
const toMap = (lat: number, lon: number): Point => [(lon - BOX.west) * KX, (BOX.north - lat) * KY];
const SIZE = toMap(BOX.south, BOX.east).map(Math.round);
type Raw = { id: string; kind: string; wkt: string; name?: string; levels?: string; height?: string };
const lines = (wkt: string): Point[][] => [...wkt.matchAll(/\(([^()]+)\)/g)].map((m) => m[1].split(",").map((s) => { const [lon, lat] = s.trim().split(/\s+/).map(Number); return toMap(lat, lon); }));
const inside = ([x, y]: Point, m = 0) => x > -m && y > -m && x < SIZE[0] + m && y < SIZE[1] + m;
const [streets, water, green, buildings] = (await Promise.all(["streets", "water", "green", "buildings"].map((n) => json(`data/raw/map-${n}.json`)))) as Raw[][];

/** Leaves out points that lie almost on the line between their neighbours. */
function simplify(p: Point[], off: number): Point[] {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)!], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const e = d < 0.01 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / d;
    if (e > far) { far = e; at = i; }
  }
  return far <= off ? [a, b] : [...simplify(p.slice(0, at + 1), off).slice(0, -1), ...simplify(p.slice(at), off)];
}
const flat = (p: Point[], off = 0.7) => simplify(p, off).flatMap(([x, y]) => [Math.round(x), Math.round(y)]);
const ring = (p: Point[], off?: number) => { const f = flat(p, off); return f.slice(0, -2); }; // the last point is the first one again
const areas = (list: Raw[], off?: number) => list.filter((r) => /POLYGON/.test(r.wkt)).map((r) => lines(r.wkt)).filter((l) => l.some((x) => x.some((p) => inside(p)))).map((l) => l.map((x) => ring(x, off)).filter((x) => x.length >= 6)).filter((l) => l.length);

/** Metres: from the map where it says so, otherwise a low guess for sheds and four floors for a town house. */
const LOW = /shed|garage|carport|roof|allotment|hut|cabin|kiosk|greenhouse|service|toilets|bicycle/;
const height = (r: Raw) => Math.round(parseFloat(r.height ?? "") || (parseFloat(r.levels ?? "") || 0) * 3 + (r.levels && r.levels !== "0" ? 1 : 0) || (LOW.test(r.kind) ? 3 : 13));
/** Outlines run one way and holes the other, so that shadows can be drawn as one shape. */
const turn = (f: number[], hole: boolean) => {
  let sum = 0; for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length; sum += f[i] * f[j + 1] - f[j] * f[i + 1]; }
  if (sum > 0 !== hole) return f;
  const out: number[] = []; for (let i = f.length - 2; i >= 0; i -= 2) out.push(f[i], f[i + 1]); return out;
};
/** The bay: joins the pieces of the coast and closes them far out at sea. */
function sea() {
  const rest = water.filter((w) => w.kind === "coastline").flatMap((w) => lines(w.wkt)), chains: Point[][] = [], same = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
  while (rest.length) {
    let c = rest.pop()!;
    for (let i = 0; i < rest.length; i++) {
      const l = rest[i];
      if (same(c.at(-1)!, l[0])) c = [...c, ...l.slice(1)]; else if (same(l.at(-1)!, c[0])) c = [...l, ...c.slice(1)]; else continue;
      rest.splice(i, 1); i = -1;
    }
    chains.push(c);
  }
  const closed = chains.filter((c) => same(c[0], c.at(-1)!)), open = chains.filter((c) => !same(c[0], c.at(-1)!)).sort((a, b) => b[0][1] - a[0][1]); // from south to north
  console.log("coast:", open.map((c) => `${c[0].map(Math.round)} -> ${c.at(-1)!.map(Math.round)}`).join("; "), "+", closed.length, "islands and piers");
  const north = open.at(-1)!.at(-1)!, south = open[0][0];
  return [ring([...open.flat(), [9000, north[1]], [9000, south[1]], south]), ...closed.map((c) => ring(c))];
}

/** The streets people can walk, without the points where there is nothing to choose. */
function walking(): Streets {
  const at = new Map<string, Point>(), next = new Map<string, Map<string, number>>(), key = ([x, y]: Point) => `${x.toFixed(1)},${y.toFixed(1)}`;
  for (const s of streets) if (s.wkt.startsWith("LINESTRING") && !/motorway|trunk|construction|proposed|corridor|raceway|elevator|platform/.test(s.kind)) {
    const l = lines(s.wkt)[0];
    for (let i = 1; i < l.length; i++) {
      const a = key(l[i - 1]), b = key(l[i]), d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
      if (a === b || !inside(l[i], 400)) continue;
      at.set(a, l[i - 1]).set(b, l[i]);
      for (const [p, q] of [[a, b], [b, a]]) { if (!next.has(p)) next.set(p, new Map()); next.get(p)!.set(q, d); }
    }
  }
  // only the largest connected part: a courtyard path that joins nothing leads nowhere
  let town = new Set<string>(); const seen = new Set<string>();
  for (const start of next.keys()) if (!seen.has(start)) {
    const part = new Set([start]), todo = [start];
    while (todo.length) for (const n of next.get(todo.pop()!)!.keys()) if (!part.has(n)) { part.add(n); todo.push(n); }
    part.forEach((p) => seen.add(p)); if (part.size > town.size) town = part;
  }
  const junctions = [...town].filter((k) => next.get(k)!.size !== 2), no = new Map(junctions.map((k, i) => [k, i])), e: number[][] = [];
  for (const start of junctions) for (const first of next.get(start)!.keys()) {
    const bends: Point[] = [at.get(start)!]; let before = start, now = first, long = next.get(start)!.get(first)!;
    while (!no.has(now)) { bends.push(at.get(now)!); const on = [...next.get(now)!.keys()].find((k) => k !== before)!; long += next.get(now)!.get(on)!; before = now; now = on; }
    bends.push(at.get(now)!);
    if (no.get(start)! < no.get(now)! || (start === now && first < before)) e.push([no.get(start)!, no.get(now)!, Math.round(long), ...flat(bends, 1).slice(2, -2)]);
  }
  return { n: junctions.flatMap((k) => at.get(k)!.map(Math.round)), e };
}

// the places: everything the planner could choose for somebody
const all = joinPlaces((await json("data/places.json")).places, (await json("data/facts/qwen3-8b.json")).facts, await json("data/checked.json"));
const texts = (await json("data/texts.json")) as Record<string, [string, string]>;
const now = new Date(2027, 5, 17, 17), ROLES: Role[] = ["see", "play", "outside", "lunch", "coffee", "dinner", "drink"];
const useful = (p: Place) => (["date", "friends", "family"] as Occasion[]).some((occasion) => (["low", "medium", "high"] as Budget[]).some((budget) => ROLES.some((role) =>
  (p.hours || p.checked?.hours || role === "outside") && rate(p, role, { occasion, budget, from: now, to: now }) > 1)));
/** What the website needs to show a place in a list and to plan a visit. */
const forSite = (p: Place) => {
  const kind = kindOf(p) ?? "sight", { description: _, "description:en": english, ...tags } = p.tags, said = english; // the other descriptions are in Danish
  return { ...p, tags, hoursFrom: null, at: toMap(p.lat, p.lon).map(Math.round), text: texts[p.id]?.[0], price: texts[p.id]?.[1], said: said && said.length <= 200 ? said : undefined,
    list: listOf(kind), label: p.kind === "statue" ? "Statue" : labelOf(kind), stay: stayOf(kind), always: openAir(kind) };
};
const LEFT_OUT = new Set(["wikivoyage/Sea swimming course"]); // 500 metres of open water between buoys
const places = all.filter((p) => !LEFT_OUT.has(p.id) && inside(toMap(p.lat, p.lon)) && useful(p)).map(forSite);
const walk = walking(), wide = (k: string) => /^(primary|secondary|tertiary|trunk)$/.test(k);
const ways = (test: (k: string) => boolean) => streets.filter((s) => s.wkt.startsWith("LINESTRING") && test(s.kind)).map((s) => lines(s.wkt)[0]).filter((l) => l.some((p) => inside(p))).map((l) => flat(l, 1));
// minutes on foot from every place to the ones after it; 0 is too far. Counted here, so that a phone does not have to.
const w = walker(walk), minutes = places.map((a, i) => places.slice(i + 1).map((b) => { const m = w.minutes(a.at as Point, b.at as Point); return m <= MAX_WALK ? m : 0; }));
// everything else that is in a list; the same place twice (from the map and from the guide) counts once
const same = (a: Place, b: Place) => a.name.toLowerCase().replace(/\W/g, "") === b.name.toLowerCase().replace(/\W/g, "") && Math.hypot(...toMap(a.lat, a.lon).map((v, i) => v - toMap(b.lat, b.lon)[i])) < 150;
// rooms inside a house, garden beds inside a museum or the botanical garden, and a cinema under its old name
const NOT_ALONE = /^(Lille Sal|Store Sal|Symfonisk Sal|Rytmisk Sal|Frk\. Wahlstrøms have|Købmandsgårdens .*|Skolelærerens have|Præsteenkens have|Klatreplanter|Surbundsbedene|Staudehaven|Temahaverne|Stenpartiet|Danske Plantesamfund|Steno Museets lægeurtehave|Frederiksbjerg|CinemaxX)$/;
const others: Place[] = [];
for (const p of [...all, ...((await json("data/more.json")) as Place[])].sort((a, b) => Number(Boolean(b.hours)) - Number(Boolean(a.hours))))
  if (inside(toMap(p.lat, p.lon)) && kindOf(p) && !NOT_ALONE.test(p.name) && !places.some((q) => q.id === p.id || same(p, q)) && !others.some((q) => same(p, q))) others.push(p);
// the planner chooses from the first ones only
const data = { size: SIZE, planned: places.length, places: [...places, ...others.map(forSite)], minutes, streets: walk, map: {
  sea: sea(), water: areas(water), green: areas(green, 1.5), buildings: buildings.flatMap((b) => [...b.wkt.matchAll(/\(\((?:[^()]|\)\s*,\s*\((?!\())+\)\)/g)].map((m) => [height(b), ...(areas([{ ...b, wkt: `POLYGON${m[0]}` }])[0] ?? []).map((r, i) => turn(r, i > 0))]).filter((x) => x.length > 1)),
  river: water.filter((w) => w.kind === "river" && w.wkt.startsWith("LINESTRING")).flatMap((w) => lines(w.wkt)).map((l) => flat(l)), wide: ways(wide) } };
await writeFile("site/data/city.json", JSON.stringify(data));
const lists: Record<string, number> = {}; for (const p of data.places) lists[p.list] = (lists[p.list] ?? 0) + 1;
console.log({ places: places.length, all: data.places.length, lists, withHours: data.places.filter((p) => p.always || p.hours || p.checked?.hours).length, withWebsite: data.places.filter((p) => p.website).length, withText: places.filter((p) => p.text).length, junctions: walk.n.length / 2, streets: walk.e.length, buildings: data.map.buildings.length, realHeight: buildings.filter((b) => parseFloat(b.height ?? "") || parseFloat(b.levels ?? "")).length });
