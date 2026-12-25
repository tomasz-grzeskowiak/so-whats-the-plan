// The website's own data file, with many outings planned on it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { coloursAt, contrast } from "../site/light.ts";
import { openChecker } from "./open.ts";
import { LISTS } from "./kinds.ts";
import { fillFree, maybeOpen, planMine, type Pick } from "./mine.ts";
import { makePlan, MAX_WALK, otherStops, type Place, type Request } from "./planner.ts";
import { walker, type Point, type Streets } from "./streets.ts";

const city = JSON.parse(readFileSync("site/data/city.json", "utf8")) as { planned: number; places: (Pick & { at: Point })[]; minutes: number[][]; streets: Streets };
const planned = city.places.slice(0, city.planned);
const isOpen = openChecker(56.156, 10.205), row = new Map(planned.map((p, i) => [p.id, i]));
const walk = (a: Place, b: Place) => { const [i, j] = [row.get(a.id)!, row.get(b.id)!].sort((x, y) => x - y); return city.minutes[i][j - i - 1] || Infinity; };

test("after a swap the plan still holds", () => {
  const r: Request = { occasion: "date", budget: "medium", from: new Date(2027, 5, 17, 17), to: new Date(2027, 5, 17, 22) }, { stops } = makePlan(planned, r, isOpen, { walk })!;
  for (const i of stops.keys()) {
    const options = otherStops(stops, i, planned, r, isOpen, walk); assert.ok(options.length, `stop ${i + 1} can change`);
    for (const o of options) for (const s of o) assert.ok(s.walk <= MAX_WALK && isOpen(s.place, s.from, s.to), s.place.name);
  }
});
test("the stored walks are the walks along the streets", () => {
  const w = walker(city.streets);
  for (let i = 0; i < 300; i += 23) for (let j = i + 1; j < planned.length; j += 31) {
    const m = w.minutes(city.places[i].at, city.places[j].at); assert.equal(city.minutes[i][j - i - 1], m <= MAX_WALK ? m : 0);
  }
});
test("text can be read in every light", () => {
  for (let up = 58; up >= -30; up -= 0.5) {
    const c = coloursAt(up);
    assert.ok(contrast(c.ink, c.ground) >= 4.5, `text at ${up}: ${contrast(c.ink, c.ground)}`);
    assert.ok(contrast(c.num, c.lit) >= 3, `numbers at ${up}: ${contrast(c.num, c.lit)}`);
    assert.ok(contrast(c.way, c.ground) >= 3, `the way at ${up}: ${contrast(c.way, c.ground)}`);
  }
});
test("every list has places, and every place has what the website shows", () => {
  for (const l of LISTS) assert.ok(city.places.filter((p) => p.list === l.id).length >= 20, l.name);
  assert.equal(new Set(city.places.map((p) => p.id)).size, city.places.length, "no place twice");
  for (const p of city.places) assert.ok(p.name && p.at.every((v) => v >= 0) && p.stay[0] > 0 && p.stay[1] >= p.stay[0] && (!p.website || !/["<>\s]/.test(p.website)), p.id);
});
test("plans of picked places hold, also when the free time is filled", () => {
  const w = walker(city.streets, 6000), far = new Map<string, number>(), onFoot = (a: Place, b: Place) => { const k = [a.id, b.id].sort().join("|"); let v = far.get(k); if (v === undefined) far.set(k, (v = w.minutes((a as Pick & { at: Point }).at, (b as Pick & { at: Point }).at))); return v; };
  const open = maybeOpen(isOpen), r: Request = { occasion: "friends", budget: "medium", from: new Date(2027, 5, 17, 11), to: new Date(2027, 5, 17, 21) };
  for (let n = 0; n < 12; n++) {
    const picks = Array.from({ length: 1 + (n % 6) }, (_, i) => city.places[(n * 97 + i * 211) % city.places.length]), list = fillFree(picks, planned, r, isOpen, onFoot);
    for (const some of [picks, list]) {
      const m = planMine(some, r, isOpen, onFoot); assert.equal(m.stops.length + m.left.length, some.length);
      for (const [i, s] of m.stops.entries()) { assert.ok(open(s.place, s.from, s.to) && +s.to <= +r.to, s.place.name); if (i) assert.ok(+s.from >= +m.stops[i - 1].to + s.walk * 60_000); }
    }
    assert.ok(planMine(list, r, isOpen, onFoot).stops.length >= planMine(picks, r, isOpen, onFoot).stops.length);
  }
});
