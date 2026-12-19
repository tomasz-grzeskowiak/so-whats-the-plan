// Lets a local language model (Ollama) read every description once and write down plain facts.
// Usage: node scripts/read-facts.ts [model] [--gold]   --gold reads only the test places
import { readFile, writeFile } from "node:fs/promises";
import type { Place } from "../src/planner.ts";

const args = process.argv.slice(2), goldOnly = args.includes("--gold");
const model = args.find((a) => !a.startsWith("--")) ?? "qwen3:8b";
export const FOODS = ["danish", "nordic", "french", "italian", "spanish", "asian", "middle_eastern", "burgers", "steak", "vegetarian", "cafe", "mixed", "drinks", "none"];

const LEVEL = { enum: ["good", "ok", "bad"] }, QUOTE = { type: "string" };
const answers = (properties: object) => ({ type: "object", properties, required: Object.keys(properties) });

const about = `You read one entry from a travel guide and fill in facts about the place. Use only the entry. Answer in JSON.
`;
const occasions = `
date: is it a nice place for two people on a date?
- "good": cosy, romantic, beautiful or special, a good restaurant, good cocktails or wine, art, history, nature, a show. Something to enjoy or talk about.
- "ok": nothing speaks for or against it. A plain, cheap or simple place.
- "bad": fast food, takeaway, a smoky or rowdy bar, a place made for small children.

children: is it nice for a family with young children?
- "good": the entry mentions children or families, or it is something most children enjoy (skating, swimming, animals, playgrounds, a village to explore).
- "ok": nothing speaks for or against it.
- "bad": every bar, pub and nightclub, smoking, age limits, gourmet restaurants with long or expensive menus.
quote: the exact words from the entry that best support your answers, at most 12 words.`;

// The map already says what is a restaurant and what is a park, so each kind gets only the questions that make sense.
const FOOD = {
  schema: answers({ seats_quote: QUOTE, seats: { enum: ["yes", "few", "no"] }, food: { enum: FOODS.filter((f) => f !== "none") }, quote: QUOTE, date: LEVEL, children: LEVEL }),
  rules: `${about}
seats: can guests sit down here to eat or drink?
- "yes": the normal answer for a restaurant, café, bar, pub or nightclub. Also when the entry says nothing about seats, and when takeaway is one option ("Takeaway option", "Takeaway available").
- "few": only when the entry says that there are just a few seats, or that it is mainly for takeaway.
- "no": only when the entry says that it is not a café, or that everything is to go.
seats_quote: the exact words from the entry about seats or takeaway, or "" if there are none.

food: what people mostly come for.
- "danish": traditional Danish food. "nordic": modern gourmet cooking. "french", "italian", "spanish", "steak", "vegetarian".
- "asian": Chinese, Thai, Japanese, Indian, Vietnamese, Korean, also mixed with Nordic. "middle_eastern": shawarma, falafel, pita.
- "burgers": burgers, hot dogs, fried food, American barbecue.
- "cafe": coffee, tea, cakes, bread, every bakery.
- "drinks": every bar, pub, bodega and nightclub, unless the food is the main thing.
- "mixed": several of these.
${occasions}`,
};
const OTHER = {
  schema: answers({ activity: { enum: ["see", "play", "show", "outside"] }, quote: QUOTE, date: LEVEL, children: LEVEL }),
  rules: `${about}
activity: what do visitors come to do?
- "outside": walk or rest in a park, garden, forest, beach or lake. Also when there are monuments or old houses in the park.
- "see": look at something: a museum, an exhibition, a building, a view.
- "show": watch something on a programme: theatre, concert, cinema, a football match in a stadium.
- "play": take part yourself: sports, swimming, skating, golf, games, go-karts.
${occasions}`,
};
const isFood = (p: Place) => /^(Eat|Drink)/.test(p.guide!.section);

const { places } = JSON.parse(await readFile("data/places.json", "utf8")) as { places: Place[] };
let list = places.filter((p) => (p.guide?.text.length ?? 0) > 40);
if (goldOnly) {
  const g = JSON.parse(await readFile("data/facts/gold.json", "utf8"));
  const ids = new Set([...g.sample, ...g.seats, ...(g.fresh ?? [])].map((x: { id: string }) => x.id));
  list = list.filter((p) => ids.has(p.id));
}
const tidy = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^a-z0-9æøåéè']+/g, " ").trim();
/** The first call after the graphics card has been asleep can crash the engine, so every call gets a second chance. */
async function ask(messages: object[], format?: object, tries = 3): Promise<string> {
  try {
    const r = await fetch("http://127.0.0.1:11434/api/chat", {
      method: "POST", signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({ model, stream: false, think: false, keep_alive: "15m", format, messages, options: { temperature: 0, seed: 1, num_ctx: 4096, num_gpu: 99 } }),
    });
    if (!r.ok) throw new Error(`Ollama answered ${r.status}: ${await r.text()}`);
    return (await r.json()).message.content;
  } catch (e) {
    if (tries <= 1) throw e;
    console.warn(`Trying again: ${(e as Error).message.slice(0, 120)}`);
    return ask(messages, format, tries - 1);
  }
}
await ask([{ role: "user", content: "Say hi" }]);
const out: Record<string, unknown> = {}; let badQuotes = 0; const t0 = performance.now();

for (const p of list) {
  const g = p.guide!;
  const entry = `Name: ${p.name}\nSection of the guide: ${g.section}\nPrices: ${g.price || "not given"}\nEntry: ${g.text}`;
  const a = { seats: "not_food", activity: "none", food: "none", ...JSON.parse(await ask([{ role: "system", content: (isFood(p) ? FOOD : OTHER).rules }, { role: "user", content: entry }], (isFood(p) ? FOOD : OTHER).schema)) };
  const real = (q: string) => !q || tidy(`${p.name} ${g.section} ${g.price} ${g.text}`).includes(tidy(q));
  a.quotesFound = real(a.seats_quote ?? "") && real(a.quote);
  if (!a.quotesFound) badQuotes++;
  out[p.id] = { name: p.name, ...a };
}
const file = `data/facts/${model.replace(/[:/]/g, "-")}${goldOnly ? "-gold" : ""}.json`;
await writeFile(file, JSON.stringify({ model, facts: out }, null, 1));
console.log(`${list.length} places in ${Math.round((performance.now() - t0) / 1000)} s, ${badQuotes} with a quote that is not in the text -> ${file}`);
