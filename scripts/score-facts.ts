// Compares a model's facts with the reference answers and the limits in FACTS.md.
import { readFile } from "node:fs/promises";
const file = process.argv[2] ?? "data/facts/qwen3-8b-gold.json";
const gold = JSON.parse(await readFile("data/facts/gold.json", "utf8"));
const { facts } = JSON.parse(await readFile(file, "utf8"));
const FIELDS = ["seats", "activity", "food", "date", "children"];
const SETS: [string, string, number[], number][] = [["sample", "First sample", [45, 45, 45, 42, 42], 3], ["fresh", "New sample", [27, 27, 27, 25, 25], 2]];
for (const [key, title, limits, most] of SETS) {
  const set = (gold[key] ?? []).filter((g: any) => facts[g.id]);
  if (!set.length) continue;
  let serious = 0;
  console.log(`${title} (${set.length})`);
  FIELDS.forEach((f, i) => {
    const wrong = set.filter((g: any) => !g[f].includes(facts[g.id][f]));
    if (f === "date" || f === "children") for (const g of wrong) {
      const a = facts[g.id][f];
      if ((a === "good" && g[f].includes("bad")) || (a === "bad" && g[f].includes("good"))) serious++;
    }
    const n = set.length - wrong.length;
    console.log(`  ${f.padEnd(9)} ${n} (limit ${limits[i]}) ${n >= limits[i] ? "ok" : "MISSED"}  ${wrong.map((g: any) => `${g.name}=${facts[g.id][f]} not ${g[f].join("|")}`).join("; ")}`);
  });
  console.log(`  serious   ${serious} (limit ${most}) ${serious <= most ? "ok" : "MISSED"}`);
}
const bad = gold.seats.filter((g: any) => !g.seats.includes(facts[g.id].seats));
console.log(`takeaway  ${gold.seats.length - bad.length}/${gold.seats.length} (limit 8) ${bad.length <= 1 ? "ok" : "MISSED"}  ${bad.map((g: any) => `${g.name}=${facts[g.id].seats} not ${g.seats.join("|")}`).join("; ")}`);
