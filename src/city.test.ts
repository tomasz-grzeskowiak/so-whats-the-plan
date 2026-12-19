// The website's own data file, with many outings planned on it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { coloursAt, contrast } from "../site/light.ts";
import { openChecker } from "./open.ts";
import { makePlan, MAX_WALK, otherStops, retime, type Place, type Request } from "./planner.ts";
import { fromHash, toHash } from "./share.ts";
import { walker, type Point, type Streets } from "./streets.ts";

const city = JSON.parse(readFileSync("site/data/city.json", "utf8")) as { places: (Place & { at: Point })[]; minutes: number[][]; streets: Streets };
const isOpen = openChecker(56.156, 10.205), row = new Map(city.places.map((p, i) => [p.id, i]));
const walk = (a: Place, b: Place) => { const [i, j] = [row.get(a.id)!, row.get(b.id)!].sort((x, y) => x - y); return city.minutes[i][j - i - 1] || Infinity; };

test("plans for every company, budget and weekday, in summer and in winter", () => {
  let plans = 0, links = 0;
  for (const month of [0, 5]) for (const occasion of ["date", "friends", "family"] as const) for (const budget of ["low", "medium", "high"] as const) for (let d = 11; d < 18; d++)
    for (const [a, b] of occasion === "family" ? [[10, 15], [13, 18]] : [[12, 17], [17, 22], [19, 24]]) {
      const r: Request = { occasion, budget, from: new Date(2027, month, d, a), to: new Date(2027, month, d, b) }, name = `${occasion} ${budget} ${r.from}`;
      const plan = makePlan(city.places, r, isOpen, { walk }); assert.ok(plan, `no plan: ${name}`); plans++;
      for (const [i, s] of plan.stops.entries()) {
        assert.ok(s.walk <= MAX_WALK && isOpen(occasion === "family" && s.place.checked?.children ? { ...s.place, checked: { ...s.place.checked, hours: s.place.checked.children } } : s.place, s.from, s.to), `${s.place.name}: ${name}`);
        if (i) assert.ok(+s.from >= +plan.stops[i - 1].to + s.walk * 60_000, name);
      }
      const back = fromHash(toHash(r, plan.stops))!, again = retime(back.stops.map((s) => ({ ...s, place: city.places[row.get(s.id)!], from: s.to, walk: 0 })), back.request, isOpen, walk);
      assert.deepEqual(again?.map((s) => [s.place.id, +s.from, +s.to]), plan.stops.map((s) => [s.place.id, +s.from, +s.to]), `link: ${name}`); links++;
    }
  assert.equal(plans, links);
});
test("after a swap the plan still holds", () => {
  const r: Request = { occasion: "date", budget: "medium", from: new Date(2027, 5, 17, 17), to: new Date(2027, 5, 17, 22) }, { stops } = makePlan(city.places, r, isOpen, { walk })!;
  for (const i of stops.keys()) {
    const options = otherStops(stops, i, city.places, r, isOpen, walk); assert.ok(options.length, `stop ${i + 1} can change`);
    for (const o of options) for (const s of o) assert.ok(s.walk <= MAX_WALK && isOpen(s.place, s.from, s.to), s.place.name);
  }
});
test("the stored walks are the walks along the streets", () => {
  const w = walker(city.streets);
  for (let i = 0; i < 300; i += 23) for (let j = i + 1; j < city.places.length; j += 31) {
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
