import { test } from "node:test";
import assert from "node:assert/strict";
import { walker } from "./streets.ts";
// a square of 100 m with a long diagonal that bends, and one junction nobody can reach
const s = walker({ n: [0, 0, 100, 0, 100, 100, 0, 100, 900, 900], e: [[0, 1, 100], [1, 2, 100], [2, 3, 100], [3, 0, 100], [0, 2, 260, 10, 90, 20, 95]] });

test("the shortest way goes around the square", () => {
  const w = s.way([0, 0], [100, 100])!;
  assert.equal(w.metres, 200);
  assert.equal(s.minutes([0, 0], [100, 100]), 3);
});
test("bends are walked in the right order, both ways", () => {
  const t = walker({ n: [0, 0, 100, 0], e: [[0, 1, 120, 30, 20, 60, 20]] });
  assert.deepEqual(t.way([0, 0], [100, 0])!.line.slice(1, -1), [[0, 0], [30, 20], [60, 20], [100, 0]]);
  assert.deepEqual(t.way([100, 0], [0, 0])!.line.slice(1, -1), [[100, 0], [60, 20], [30, 20], [0, 0]]);
});
test("no way to a place that is cut off", () => assert.equal(s.way([0, 0], [900, 900]), null));
