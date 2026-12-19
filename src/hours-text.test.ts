import { test } from "node:test";
import assert from "node:assert/strict";
import { hoursFromText as h } from "./hours-text.ts";

test("plain lists and ranges", () => {
  assert.equal(h("Tue-Thu 16:00-23:00; Fri Sat 12:00-02:00"), "Tu,We,Th 16:00-23:00; Fr,Sa 12:00-02:00");
  assert.equal(h("Mon-Wed Fri 10:00-16:00, Thu 10:00-17:00"), "Mo,Tu,We,Fr 10:00-16:00; Th 10:00-17:00");
  assert.equal(h("Daily 11:00-21:00"), "Mo,Tu,We,Th,Fr,Sa,Su 11:00-21:00");
  assert.equal(h("Mon-Sat 12:00-14:00 and 17:30-21:00"), "Mo,Tu,We,Th,Fr,Sa 12:00-14:00,17:30-21:00");
});
test("a lost dash is a range only when the week adds up", () => {
  assert.equal(h("Open every day (Mon Thu 10:00-22:00; Fri Sat 10:00-00:00; Sun 10:00-22:00)"),
    "Mo,Tu,We,Th 10:00-22:00; Fr,Sa 10:00-00:00; Su 10:00-22:00");
  assert.equal(h("Wed Sat 08:00-14:00"), null);
});
test("unclear text gives nothing", () => {
  for (const t of ["", "Daily", "Tue-Sat from 18:00", "Open every evening of the week", "Closed Tuesdays",
    "Mon-Fri 09:00-20:00; Sat Sun 10:00-17:00 in the summertime (check the website)",
    "Tue Thu-Sun 10:00-17:00; Wed 10:00-18:00 (closed Sundays and Mondays)"]) assert.equal(h(t), null, t);
});
