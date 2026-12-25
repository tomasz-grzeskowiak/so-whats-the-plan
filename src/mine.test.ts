import { test } from "node:test";
import assert from "node:assert/strict";
import { fillFree, planMine, type Pick } from "./mine.ts";
import { openChecker } from "./open.ts";
import type { Request } from "./planner.ts";
import { fromHash, toHash } from "./share.ts";

const isOpen = openChecker(56.15, 10.2);
const pick = (id: string, x: number, hours: string | null, more: Partial<Pick> = {}): Pick => ({ id, name: id, lat: 56.15, lon: 10.2 + x / 1000, kind: "museum", tags: {}, hours, hoursFrom: null, website: null, guide: null, stay: [60, 90], list: "see", always: false, ...more });
const walk = (a: { lon: number }, b: { lon: number }) => Math.round(Math.abs(a.lon - b.lon) * 1000);
const thursday: Request = { occasion: "friends", budget: "medium", from: new Date(2027, 5, 17, 12), to: new Date(2027, 5, 17, 18) };
const names = (m: { stops: { place: { id: string } }[] }) => m.stops.map((s) => s.place.id);

test("the opening hours decide the order", () => {
  const m = planMine([pick("late", 0, "Mo-Su 16:00-20:00"), pick("early", 1, "Mo-Su 10:00-14:00")], thursday, isOpen, walk);
  assert.deepEqual(names(m), ["early", "late"]);
  for (const [i, s] of m.stops.entries()) { assert.ok(isOpen(s.place, s.from, s.to)); if (i) assert.ok(+s.from >= +m.stops[i - 1].to + s.walk * 60_000); }
});
test("without hours to mind, the walk is short", () => {
  const m = planMine([pick("a", 0, null), pick("c", 12, null), pick("b", 6, null)], thursday, isOpen, walk);
  assert.equal(m.stops.reduce((n, s) => n + s.walk, 0), 12);
});
test("what does not fit is named, with the reason", () => {
  const all = [pick("shut", 0, "Mo 10:00-17:00"), ...Array.from({ length: 6 }, (_, i) => pick(`p${i}`, i, null))], m = planMine(all, thursday, isOpen, walk);
  assert.equal(m.left.find((l) => l.place.id === "shut")?.why, "closed");
  assert.ok(m.left.some((l) => l.why === "time"));
  assert.equal(m.stops.length + m.left.length, all.length);
  assert.ok(+m.stops.at(-1)!.to <= +thursday.to);
});
test("dinner is in the evening, and a statue can be seen at any hour", () => {
  const m = planMine([pick("dinner", 0, "Mo-Su 11:00-23:00", { list: "eat", kind: "restaurant" }), pick("museum", 1, "Mo-Su 10:00-21:00"), pick("statue", 2, null, { always: true, list: "art", stay: [10, 10] })], { ...thursday, from: new Date(2027, 5, 17, 15), to: new Date(2027, 5, 17, 20) }, isOpen, walk);
  assert.equal(m.stops.length, 3);
  assert.ok(m.stops.find((s) => s.place.id === "dinner")!.from.getHours() >= 17);
});
test("free time is filled with places that are open and near", () => {
  const guide = { section: "See / Museums", text: "", price: "", hours: null, edited: "", name: "" };
  const all = [pick("near", 3, "Mo-Su 10:00-20:00", { guide }), pick("far", 60, "Mo-Su 10:00-20:00", { guide }), pick("shut", 2, "Mo 10:00-20:00", { guide })];
  const list = fillFree([pick("mine", 0, null)], all, { ...thursday, from: new Date(2027, 5, 17, 14) }, isOpen, walk);
  assert.deepEqual(list.map((p) => p.id), ["mine", "near"]);
});
test("a link keeps the picked places", () => {
  const back = fromHash(`#${toHash(thursday, [], ["node/12", "wikivoyage/St. Pauls, a/b"])}`)!;
  assert.deepEqual(back.mine, ["node/12", "wikivoyage/St. Pauls, a/b"]);
  assert.deepEqual(back.request, thursday);
});
