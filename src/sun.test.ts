import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { daylight, momentOf, sunAt } from "./sun.ts";
const suncalc = createRequire(import.meta.url)("suncalc");

test("the sun stands where the SunCalc library puts it", () => {
  for (const t of [new Date(2027, 5, 17, 17), new Date(2027, 5, 17, 22), new Date(2027, 11, 20, 12), new Date(2027, 2, 10, 8, 30)]) {
    const mine = sunAt(t), other = suncalc.getPosition(new Date(momentOf(t)), 56.156, 10.205);
    assert.ok(Math.abs(mine.up - other.altitude) < 0.6, `height at ${t}`); // SunCalc adds the bending of light near the horizon
    assert.ok(Math.abs(mine.from - other.azimuth) < 0.3, `direction at ${t}`);
  }
});
test("summer evenings are light, winter evenings are dark", () => {
  assert.ok(daylight(new Date(2027, 5, 17, 22)));
  assert.ok(!daylight(new Date(2027, 11, 17, 17)));
});
test("summer and winter time", () => {
  assert.equal(new Date(momentOf(new Date(2027, 5, 17, 17))).toISOString(), "2027-06-17T15:00:00.000Z");
  assert.equal(new Date(momentOf(new Date(2027, 0, 20, 17))).toISOString(), "2027-01-20T16:00:00.000Z");
});
