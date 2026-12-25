import { test } from "node:test";
import { checkWeek } from "./week.ts";

test("plans for every company, budget and weekday in January", () => checkWeek(0));
