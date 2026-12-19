import { test } from "node:test";
import assert from "node:assert/strict";
import { hasSeats, makePlan, otherStops, priceLevel, rate, walkMinutes, MAX_WALK, type Facts, type Place, type Request } from "./planner.ts";
import { closedOn, openChecker } from "./open.ts";

let n = 0;
const facts = (f: Partial<Facts>): Facts => ({ seats: "yes", activity: "none", food: "mixed", date: "ok", children: "ok", ...f });
const place = (kind: string, hours: string | null, more: Partial<Place> = {}): Place => ({
  id: `test/${++n}`, name: `${kind} ${n}`, lat: 56.15 + n * 0.0002, lon: 10.2, kind, tags: {}, hours, hoursFrom: "test", website: null, guide: null, ...more,
});
const guide = (section: string, text = "A fine place", price = "") => ({ section, text, price, hours: null, edited: "2026-10-01", name: "" });
const isOpen = openChecker(56.15, 10.2);
const wednesday = (from: number, to: number, more: Partial<Request> = {}): Request =>
  ({ occasion: "date", from: new Date(2027, 0, 20, from), to: new Date(2027, 0, 20, to), budget: "medium", ...more });

const museum = place("museum", "We 10:00-20:00"), dinner = place("restaurant", "Mo-Su 17:00-22:00", { guide: guide("Eat / Mid-range") });
const bar = place("bar", "Mo-Su 16:00-24:00"), closed = place("museum", "Mo 10:00-20:00", { guide: guide("See / Museums") });

test("every stop is open for the whole visit and within a short walk", () => {
  const plan = makePlan([museum, dinner, bar, closed], wednesday(18, 22), isOpen)!;
  assert.ok(plan.stops.length >= 2);
  assert.ok(!plan.stops.some((s) => s.place === closed), "the museum that is closed on Wednesdays is left out");
  for (const s of plan.stops) { assert.ok(isOpen(s.place, s.from, s.to), s.place.name); assert.ok(s.walk <= MAX_WALK); }
});
test("no plan when nothing is open", () => assert.equal(makePlan([closed, dinner], wednesday(8, 11), isOpen), null));
test("a place too far away is not used", () => {
  const far = place("restaurant", "24/7", { lat: 56.25, guide: guide("Eat / Mid-range") });
  assert.ok(walkMinutes(museum, far) > MAX_WALK);
  assert.equal(makePlan([museum, far], wednesday(18, 21), isOpen), null);
});
test("two sources must both say open", () => {
  const p = place("museum", "We 10:00-20:00", { guide: { ...guide("See / Museums"), hours: "We 10:00-17:00" } });
  assert.ok(isOpen(p, new Date(2027, 0, 20, 15), new Date(2027, 0, 20, 16)));
  assert.ok(!isOpen(p, new Date(2027, 0, 20, 18), new Date(2027, 0, 20, 19)));
});
test("nobody is sent to a dark park", () => {
  const park = place("park", null);
  assert.ok(isOpen(park, new Date(2027, 0, 20, 12), new Date(2027, 0, 20, 13)));
  assert.ok(!isOpen(park, new Date(2027, 0, 20, 19), new Date(2027, 0, 20, 20)));
});
test("facts decide about seats and occasions", () => {
  assert.ok(!hasSeats(place("restaurant", "24/7", { facts: facts({ seats: "few" }) })));
  const bad = place("restaurant", "Mo-Su 17:00-22:00", { guide: guide("Eat / Mid-range"), facts: facts({ date: "bad" }) });
  assert.equal(makePlan([museum, bad], wednesday(18, 21), isOpen), null);
});
test("lunch and dinner are far apart and different", () => {
  const all = ["danish", "danish", "italian"].map((food) => place("restaurant", "Mo-Su 11:00-22:00", { guide: guide("Eat / Mid-range"), facts: facts({ food }) }));
  const plan = makePlan([museum, bar, ...all, place("museum", "24/7"), place("cafe", "24/7")], wednesday(12, 20), isOpen);
  const lunch = plan?.stops.find((s) => s.role === "lunch"), late = plan?.stops.find((s) => s.role === "dinner");
  if (lunch && late) {
    assert.notEqual(lunch.place.facts?.food, late.place.facts?.food);
    assert.ok(late.from.getTime() - lunch.to.getTime() >= 3 * 3_600_000);
  }
});
test("the price of a café comes from the guide", () => {
  assert.equal(priceLevel(place("cafe", null, { guide: guide("Eat / Cafés", "", "Pot of tea 95 kr") })), "medium");
  assert.equal(priceLevel(place("cafe", null, { guide: guide("Eat / Bakeries", "", "Cake 34 kr") })), "low");
  const tea = place("cafe", null, { guide: guide("Eat / Cafés", "", "Pot of tea 95 kr") });
  assert.equal(rate(tea, "coffee", wednesday(14, 18, { budget: "low" })), 0, "too expensive for a low budget");
  assert.ok(rate(tea, "coffee", wednesday(14, 18)) > 0);
});
test("the same request gives the same plan", () => {
  const list = [museum, dinner, bar], names = () => makePlan(list, wednesday(18, 22), isOpen)!.stops.map((s) => s.place.id);
  assert.deepEqual(names(), names());
});
test("the place's own website beats the map and the guide", () => {
  const p = place("museum", "We 10:00-20:00", { guide: { ...guide("See / Museums"), hours: "We 10:00-20:00" }, checked: { on: "2026-12-19", page: "", hours: "We 10:00-18:00; Th 10:00-20:00" } });
  assert.ok(!isOpen(p, new Date(2027, 0, 20, 18), new Date(2027, 0, 20, 19)));
  assert.ok(isOpen(p, new Date(2027, 0, 21, 18), new Date(2027, 0, 21, 19)));
});
test("families do not get the hours for adults", () => {
  const cafe = place("cafe", "Mo-Su 08:00-22:00", { guide: guide("Eat / Cafés", "Fine", "Cake 30 kr") });
  const pool = place("sports_centre", "Mo-Su 08:00-22:00", { tags: { sport: "swimming" }, checked: { on: "2026-12-19", page: "", hours: "Mo-Su 08:00-22:00", children: "Mo-Su 08:00-18:00" } });
  const evening = (occasion: "family" | "friends") => makePlan([cafe, pool], wednesday(17, 20, { occasion }), isOpen);
  assert.equal(evening("family"), null);
  assert.ok(evening("friends"));
});
test("closed days in the guide's text", () => {
  assert.ok(closedOn("Closed Mondays and Tuesdays", 2));
  assert.ok(closedOn("Tue-Sun 11:00-18:00 (closed Mondays)", 1));
  assert.ok(!closedOn("Closed Mondays and Tuesdays", 3));
  assert.ok(!closedOn("Wed-Sat from noon (kitchen closed 15:30-17:30)", 3));
});
test("a cocktail bar is too expensive for a low budget", () => {
  const bar = place("bar", "Mo-Su 16:00-24:00", { guide: guide("Drink / Elsewhere", "A fashionable cocktail bar") });
  assert.equal(rate(bar, "drink", wednesday(18, 22, { budget: "low" })), 0);
  assert.ok(rate(bar, "drink", wednesday(18, 22)) > 0);
});
test("an expensive dinner takes at least two hours", () => {
  const fine = place("restaurant", "Mo-Su 17:00-23:00", { guide: guide("Eat / Splurge", "Six courses") });
  const plan = makePlan([museum, fine], wednesday(17, 22, { budget: "high" }), isOpen)!;
  const dinner = plan.stops.find((s) => s.place === fine)!;
  assert.ok(dinner.to.getTime() - dinner.from.getTime() >= 120 * 60_000);
});
test("a stop can be changed and the times follow", () => {
  const other = place("restaurant", "Mo-Su 17:00-22:00", { guide: guide("Eat / Mid-range") }), shut = place("restaurant", "Mo 17:00-22:00", { guide: guide("Eat / Mid-range") });
  const r = wednesday(17, 22), all = [museum, dinner, bar, other, shut], plan = makePlan([museum, dinner, bar], r, isOpen)!;
  const at = plan.stops.findIndex((s) => s.place === dinner), options = otherStops(plan.stops, at, all, r, isOpen);
  assert.deepEqual(options.map((o) => o[at].place), [other], "open, and not in the plan yet");
  for (const [i, s] of options[0].entries()) { assert.equal(+s.to, +plan.stops[i].to); if (i) assert.ok(+s.from >= +options[0][i - 1].to + s.walk * 60_000); }
});
test("another plan leaves out what was already shown", () => {
  const second = place("museum", "We 10:00-20:00", { guide: guide("See / Museums") }), r = wednesday(17, 20), all = [museum, second, dinner];
  const first = makePlan(all, r, isOpen)!.stops.find((s) => s.role === "see")!.place;
  const next = makePlan(all, r, isOpen, { avoid: new Set([first.id]) })!.stops.find((s) => s.role === "see")!.place;
  assert.notEqual(first.id, next.id);
});
