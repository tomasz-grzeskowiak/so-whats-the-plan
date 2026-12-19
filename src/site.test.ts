import { test } from "node:test";
import assert from "node:assert/strict";
import { firstOuting, holiday } from "./day.ts";
import { fromHash, toHash } from "./share.ts";
import type { Place, Stop } from "./planner.ts";

test("Danish holidays", () => {
  assert.equal(holiday(new Date(2027, 2, 28, 15)), "Easter Sunday");
  assert.equal(holiday(new Date(2026, 3, 2)), "Maundy Thursday");
  assert.equal(holiday(new Date(2027, 4, 6)), "Ascension Day");
  assert.equal(holiday(new Date(2027, 4, 17)), "Whit Monday");
  assert.equal(holiday(new Date(2027, 5, 17)), null);
});
test("the first outing is ahead, on an ordinary day", () => {
  assert.equal(+firstOuting(new Date(2027, 5, 17, 9)).from, +new Date(2027, 5, 17, 17));
  assert.equal(+firstOuting(new Date(2027, 5, 17, 18)).from, +new Date(2027, 5, 18, 17));
  assert.equal(+firstOuting(new Date(2026, 11, 23, 20)).from, +new Date(2026, 11, 27, 12), "after Christmas");
});
test("a link brings the same plan back, also after midnight", () => {
  const request = { occasion: "friends", budget: "low", from: new Date(2027, 5, 17, 20), to: new Date(2027, 5, 18, 1) } as const;
  const stop = (id: string, role: Stop["role"], to: Date) => ({ place: { id } as Place, role, to, from: request.from, walk: 0 });
  const stops = [stop("node/12", "dinner", new Date(2027, 5, 17, 21, 30)), stop("wikivoyage/St. Pauls: a/b", "drink", new Date(2027, 5, 18, 0, 45))];
  const back = fromHash("#" + toHash(request, stops))!;
  assert.deepEqual(back.request, request);
  assert.deepEqual(back.stops, stops.map((s) => ({ role: s.role, id: s.place.id, to: s.to })));
});
test("a broken link is not a plan", () => {
  for (const bad of ["", "#x", "#2027-02-31/17-22/date/medium", "#2027-06-17/17-18/date/medium", "#2027-06-17/17-22/dog/medium", "#2027-06-17/17-22/date/medium/see:n1:2560", "#2027-06-17/17-22/date/medium/see:%E0%A4%A:1800"]) assert.equal(fromHash(bad), null, bad);
});
