// Makes the twelve plans of a round from TRIAL.md and prints them for a person to judge. --save keeps them in data/.
import { readFile, writeFile } from "node:fs/promises";
import { makePlan, priceLevel, type Budget, type Occasion, type Place } from "../src/planner.ts";
import { openChecker } from "../src/open.ts";
import { joinPlaces } from "../src/places.ts";

const json = async (file: string) => JSON.parse(await readFile(file, "utf8"));
const places: Place[] = joinPlaces((await json("data/places.json")).places, (await json("data/facts/qwen3-8b.json")).facts, await json("data/checked.json"));
type Day = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
type Case = [Occasion, Day, string, string, Budget];
const ROUNDS: Record<string, { monday: [number, number]; first: number; cases: Case[] }> = {
  "1": { monday: [0, 18], first: 1, cases: [
    ["date", "Wed", "18:00", "22:00", "medium"], ["date", "Fri", "19:00", "23:30", "high"], ["date", "Sun", "13:00", "17:00", "low"], ["date", "Mon", "18:00", "21:30", "medium"],
    ["friends", "Fri", "20:00", "25:00", "low"], ["friends", "Sat", "12:00", "18:00", "medium"], ["friends", "Tue", "19:00", "23:00", "low"], ["friends", "Sun", "15:00", "20:00", "medium"],
    ["family", "Sat", "10:00", "15:00", "medium"], ["family", "Sun", "09:30", "13:00", "low"], ["family", "Wed", "14:00", "18:00", "medium"], ["family", "Mon", "10:00", "14:00", "low"],
  ] },
  "2": { monday: [2, 8], first: 13, cases: [
    ["date", "Tue", "17:30", "21:30", "medium"], ["date", "Thu", "18:00", "23:00", "high"], ["date", "Sat", "14:00", "20:00", "medium"], ["date", "Sun", "11:00", "14:30", "low"],
    ["friends", "Wed", "18:00", "23:00", "medium"], ["friends", "Sat", "18:00", "25:00", "medium"], ["friends", "Thu", "16:00", "20:00", "low"], ["friends", "Mon", "18:00", "22:00", "low"],
    ["family", "Fri", "14:30", "18:30", "medium"], ["family", "Sat", "13:00", "17:00", "low"], ["family", "Sun", "11:00", "16:00", "medium"], ["family", "Tue", "09:30", "13:00", "low"],
  ] },
  "3": { monday: [3, 19], first: 25, cases: [
    ["date", "Wed", "17:00", "21:30", "medium"], ["date", "Sat", "11:00", "16:00", "medium"], ["date", "Fri", "18:30", "23:00", "medium"], ["date", "Sun", "14:00", "19:00", "high"],
    ["friends", "Fri", "17:00", "23:00", "medium"], ["friends", "Sun", "12:00", "17:00", "low"], ["friends", "Wed", "19:00", "23:30", "low"], ["friends", "Sat", "15:00", "22:00", "medium"],
    ["family", "Sat", "09:30", "14:00", "low"], ["family", "Sun", "13:00", "18:00", "medium"], ["family", "Thu", "15:00", "18:30", "low"], ["family", "Fri", "10:00", "15:00", "medium"],
  ] },
  "4": { monday: [5, 14], first: 37, cases: [
    ["date", "Thu", "17:00", "22:00", "medium"], ["date", "Tue", "18:00", "22:00", "low"], ["date", "Sun", "12:00", "17:00", "medium"], ["date", "Sat", "17:00", "23:00", "high"],
    ["friends", "Thu", "18:00", "23:30", "low"], ["friends", "Sat", "13:00", "19:00", "low"], ["friends", "Mon", "17:00", "21:30", "medium"], ["friends", "Fri", "16:00", "22:30", "medium"],
    ["family", "Tue", "15:30", "19:30", "medium"], ["family", "Sat", "11:00", "16:00", "low"], ["family", "Sun", "10:00", "14:30", "medium"], ["family", "Thu", "09:00", "13:30", "low"],
  ] },
};
const round = process.argv[2] ?? "4", { monday, first, cases: S } = ROUNDS[round];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const at = (d: Day, t: string) => { const [h, m] = t.split(":").map(Number); return new Date(2027, monday[0], monday[1] + DAYS.indexOf(d), h, m); };
const hm = (d: Date) => d.toTimeString().slice(0, 5);
const isOpen = openChecker(56.156, 10.21);
const out: unknown[] = [];
for (const [i, [occasion, d, a, b, budget]] of S.entries()) {
  const t0 = performance.now();
  const plan = makePlan(places, { occasion, from: at(d, a), to: at(d, b), budget }, isOpen);
  console.log(`\n${i + first}. ${occasion}, ${d} ${a}-${b}, ${budget}  (${Math.round(performance.now() - t0)} ms)${plan ? "" : "  NO PLAN"}`);
  for (const s of plan?.stops ?? [])
    console.log(`   ${hm(s.from)}-${hm(s.to)} ${s.role.padEnd(7)} ${s.place.name} [${s.place.kind}${s.place.tags.cuisine ? `, ${s.place.tags.cuisine}` : ""}] walk ${s.walk} | ${s.place.hours} (${s.place.edited})${s.place.guide?.hours ? ` + guide ${s.place.guide.hours}` : ""} | ${priceLevel(s.place) ?? "price ?"} ${s.place.guide?.price.slice(0, 60) ?? ""} | ${s.place.checked ? `website ${s.place.checked.hours}` : "NOT CHECKED"}`);
  if (plan) for (const s of plan.stops) if (s.place.guide?.text) console.log(`      "${s.place.guide.text.slice(0, 170)}"`);
  out.push({ n: i + first, occasion, day: d, from: a, to: b, budget, stops: plan?.stops.map((s) => ({ id: s.place.id, name: s.place.name, role: s.role, from: hm(s.from), to: hm(s.to), walk: s.walk, website: s.place.website, checked: Boolean(s.place.checked?.hours) })) ?? [] });
}
if (process.argv.includes("--save")) await writeFile(`data/trial-${round}.json`, JSON.stringify(out, null, 1));
