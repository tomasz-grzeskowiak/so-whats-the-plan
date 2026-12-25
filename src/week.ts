// Plans a whole week on the website's own data. Summer and winter are two test files, so that they run at the same time.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openChecker } from "./open.ts";
import { makePlan, MAX_WALK, retime, type Place, type Request } from "./planner.ts";
import { fromHash, toHash } from "./share.ts";

const city = JSON.parse(readFileSync("site/data/city.json", "utf8")) as { planned: number; places: Place[]; minutes: number[][] };
const planned = city.places.slice(0, city.planned);
const isOpen = openChecker(56.156, 10.205), row = new Map(planned.map((p, i) => [p.id, i]));
const walk = (a: Place, b: Place) => { const [i, j] = [row.get(a.id)!, row.get(b.id)!].sort((x, y) => x - y); return city.minutes[i][j - i - 1] || Infinity; };

/** Plans for every company, budget and weekday of one week: open, near, and the same again from a link. */
export function checkWeek(month: number) {
  let plans = 0, links = 0;
  for (const occasion of ["date", "friends", "family"] as const) for (const budget of ["low", "medium", "high"] as const) for (let d = 11; d < 18; d++)
    for (const [a, b] of occasion === "family" ? [[10, 15], [13, 18]] : [[12, 17], [17, 22], [19, 24]]) {
      const r: Request = { occasion, budget, from: new Date(2027, month, d, a), to: new Date(2027, month, d, b) }, name = `${occasion} ${budget} ${r.from}`;
      const plan = makePlan(planned, r, isOpen, { walk }); assert.ok(plan, `no plan: ${name}`); plans++;
      for (const [i, s] of plan.stops.entries()) {
        assert.ok(s.walk <= MAX_WALK && isOpen(occasion === "family" && s.place.checked?.children ? { ...s.place, checked: { ...s.place.checked, hours: s.place.checked.children } } : s.place, s.from, s.to), `${s.place.name}: ${name}`);
        if (i) assert.ok(+s.from >= +plan.stops[i - 1].to + s.walk * 60_000, name);
      }
      const back = fromHash(toHash(r, plan.stops))!, again = retime(back.stops.map((s) => ({ ...s, place: city.places[row.get(s.id)!], from: s.to, walk: 0 })), back.request, isOpen, walk);
      assert.deepEqual(again?.map((s) => [s.place.id, +s.from, +s.to]), plan.stops.map((s) => [s.place.id, +s.from, +s.to]), `link: ${name}`); links++;
    }
  assert.equal(plans, links);
}
