import { test } from "node:test";
import assert from "node:assert/strict";
import { checkFacts } from "./facts.ts";

const seats = (seats_quote: string, seats: "few" | "no" = "few") =>
  checkFacts({ seats, seats_quote, activity: "none", food: "mixed", date: "ok", children: "ok", quotesFound: true }).seats;

test("no seats is believed when the words say so", () => {
  assert.equal(seats("only has a few seats and most meals here are sold as take-aways"), "few");
  assert.equal(seats("although it is mainly a takeout bakery shop"), "few");
  assert.equal(seats("Coffees and other beverages to go.", "no"), "no");
});
test("no seats is not believed without a reason", () => {
  for (const q of ["", "Takeaway offered", "Take-away options", "Children's menu and takeaway available", "you can book a table online"])
    assert.equal(seats(q), "yes", q);
});
