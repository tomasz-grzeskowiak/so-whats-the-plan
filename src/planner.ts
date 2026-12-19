// Puts 2 to 4 stops in order: each one open for the whole visit, close to the last one, and fit for the occasion.
export type Occasion = "date" | "friends" | "family";
export type Budget = "low" | "medium" | "high";
export type Guide = { section: string; text: string; price: string; hoursText?: string; hours: string | null; edited: string; name: string };
/** Plain facts a language model read in the guide's description, see FACTS.md. */
export type Facts = {
  seats: "yes" | "few" | "no" | "not_food"; activity: "see" | "play" | "show" | "outside" | "none"; food: string;
  date: "good" | "ok" | "bad"; children: "good" | "ok" | "bad";
};
export type Place = {
  id: string; name: string; lat: number; lon: number; kind: string; edited?: string; tags: Record<string, string>;
  hours: string | null; hoursFrom: string | null; website: string | null; guide: Guide | null; facts?: Facts;
  /** Hours read by hand on the place's own website; null when the website shows none. */
  checked?: { on: string; page: string; hours: string | null; children?: string; note?: string };
};
export type Request = { occasion: Occasion; from: Date; to: Date; budget: Budget };
export type Stop = { place: Place; role: Role; from: Date; to: Date; walk: number };
export type Plan = { stops: Stop[]; score: number };
export type Role = "see" | "play" | "outside" | "lunch" | "coffee" | "dinner" | "drink";
/** True only when every source that gives hours says the place is open from start to end. */
export type IsOpen = (p: Place, from: Date, to: Date) => boolean;
/** Minutes on foot between two places. */
export type Walk = (a: Place, b: Place) => number;

export const MAX_WALK = 15;
const MIN = 60_000;

export function walkMinutes(a: Place, b: Place) {
  const y = (a.lat - b.lat) * 111_320, x = (a.lon - b.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.ceil((Math.hypot(x, y) * 1.3) / 80); // streets are about 30% longer than a straight line; 80 m a minute
}

export function priceLevel(p: Place): Budget | null {
  const s = p.guide?.section ?? "";
  if (/Caf|Baker/.test(s)) { // the guide gives no level here, so the first price decides
    const first = Number(/kr (\d+)|(\d+) kr/.exec(p.guide?.price ?? "")?.slice(1).find(Boolean) ?? 0);
    return first > 80 ? "medium" : "low";
  }
  if (/^Drink/.test(s)) { // bars have no level in the guide either; a cocktail bar is not a cheap evening
    const text = `${p.guide!.text} ${p.guide!.price}`;
    return /cocktail|champagne|high-end|wine/i.test(text) && !/cheap|student|affordable/i.test(text) ? "medium" : null;
  }
  if (/Budget/.test(s)) return "low";
  if (/Mid-range|Traditional|Vegetarian/.test(s)) return "medium";
  if (/Splurge|Steak/.test(s)) return "high";
  if (["fast_food", "bakery", "pastry", "cafe", "ice_cream", "food_court"].includes(p.kind)) return "low";
  return null;
}

const GAMES = /board ?games?|pool table|billiard|shuffleboard|arcade|karaoke|live music|jazz|darts?\b|foosball|quiz/i;
const OUTSIDE = new Set(["park", "garden", "beach", "playground"]);
const chain = (p: Place) => Boolean(p.tags.brand || p.tags["brand:wikidata"]) || /\bchain\b/i.test(p.guide?.text ?? "");
const quickBite = (p: Place) => p.kind === "fast_food" || /burger|kebab|shawarma|hot ?dog|fast ?food/i.test(`${p.name} ${p.tags.cuisine ?? ""}`);

/** Can you sit down here for an hour? Bakeries have to show that they have a café. */
export function hasSeats(p: Place): boolean {
  if (p.facts && p.facts.seats !== "not_food") return p.facts.seats === "yes" && p.tags.indoor_seating !== "no";
  const text = p.guide?.text ?? "", t = p.tags;
  if (t.indoor_seating === "no" || t.takeaway === "only") return false;
  if (/not a caf|(only|just) (has |have )?a few seats|(most|mostly|mainly)\b.{0,40}take-?away|take-?away only/i.test(text)) return false;
  if (["bakery", "pastry", "ice_cream"].includes(p.kind)) return t.indoor_seating === "yes" || t.cafe === "yes" || /\bcaf[eé]/i.test(`${p.name} ${text}`);
  return true;
}

/** How well a place fits a role for an occasion: 0 means never, about 3 means very well. */
export function fit(p: Place, role: Role, who: Occasion): number {
  const base = fitByKind(p, role, who), f = p.facts;
  if (!base || !f || who === "friends") return base;
  const word = who === "date" ? f.date : f.children;
  return word === "bad" ? 0 : word === "good" ? base + 0.7 : base;
}

function fitByKind(p: Place, role: Role, who: Occasion): number {
  const text = `${p.name} ${p.guide?.text ?? ""} ${p.tags.description ?? ""}`, sport = p.tags.sport ?? "";
  const pick = (date: number, friends: number, family: number) => ({ date, friends, family })[who];
  if (["lunch", "coffee", "dinner", "drink"].includes(role) && !hasSeats(p)) return 0;
  if (who === "date" && ["lunch", "coffee", "dinner"].includes(role) && (chain(p) || quickBite(p) || p.facts?.food === "burgers")) return 0;
  switch (role) {
    case "see":
      if (/arkiv|archive/i.test(p.name)) return 0;
      if (p.kind === "museum") return pick(3, 2, 2.5);
      if (p.kind === "viewpoint") return pick(3, 2, 2);
      if (p.kind === "gallery" || p.kind === "arts_centre") return pick(2, 1, 0);
      if (p.kind === "zoo") return pick(1, 1, 3);
      if (p.kind === "aquarium") return pick(1, 0.5, 2);
      if (p.kind === "library" && p.guide) return pick(1, 0, 3);
      return p.kind === "other" && p.facts?.activity === "see" ? pick(1.5, 1, 1.5) : 0;
    case "play":
      if (p.kind === "escape_game") return pick(2, 3, 1);
      if (/climbing/.test(sport) && /boulder/i.test(p.name)) return pick(1.5, 3, 1.5);
      if (/swimming/.test(sport)) return pick(0.5, 1, 3);
      if (p.facts?.activity === "play") return pick(1.5, 2.7, 2);
      if (["bar", "pub"].includes(p.kind) && GAMES.test(text)) return pick(0, 1.3, 0); // darts in a pub: better than nothing
      return 0;
    case "outside":
      if (!OUTSIDE.has(p.kind)) return 0;
      if (p.kind === "playground") return pick(0, 0, 3);
      return p.guide ? pick(2, 1, 2) : 0.3;
    case "lunch": case "dinner":
      if (p.kind === "food_court") return pick(1.5, 3, 2.5);
      if (p.kind === "cafe") return role === "lunch" ? pick(2, 2, 2) : 0;
      if (p.kind === "bakery") return role === "lunch" ? pick(0.5, 0.5, 1.5) : 0;
      if (p.kind === "fast_food") return pick(0, 1, 1);
      if (p.kind === "restaurant") return pick(3, 2, 2);
      return 0;
    case "coffee":
      if (p.kind === "cafe") return chain(p) ? pick(0, 1, 1.5) : pick(3, 2, 2.5);
      if (["bakery", "pastry", "ice_cream"].includes(p.kind)) return pick(1.5, 1, 2.5);
      return 0;
    case "drink":
      if (p.kind === "bar" || p.kind === "pub") {
        if (/cocktail|wine|vin/i.test(text)) return pick(3, 2, 0);
        return pick(/student|cheap|dive|bodega|smok/i.test(text) ? 0.5 : 1.5, 2.5, 0);
      }
      return p.kind === "nightclub" ? pick(0, 1.5, 0) : 0;
  }
}

const LENGTH: Record<Role, [shortest: number, longest: number]> = {
  see: [60, 120], play: [60, 120], outside: [30, 60], lunch: [60, 75], coffee: [40, 60], dinner: [75, 105], drink: [60, 120],
};
function lengthOf(p: Place, role: Role): [number, number] {
  if (p.kind === "viewpoint") return [60, 60]; // a view is not worth two hours
  if (role === "dinner" && priceLevel(p) === "high") return [120, 150]; // several courses
  return LENGTH[role];
}
const WINDOW: Partial<Record<Role, [number, number]>> = { lunch: [11, 14], dinner: [17, 20.5], coffee: [9, 17.5], drink: [15, 24] };
const DO: Role[] = ["see", "play", "outside"];

function recipes(r: Request): Role[][] {
  const hours = (r.to.getTime() - r.from.getTime()) / 3_600_000, out: Role[][] = [];
  const food: Role[] = r.occasion === "family" ? ["lunch", "coffee", "dinner"] : ["lunch", "coffee", "dinner", "drink"];
  const roles = [...DO, ...food];
  const grow = (list: Role[]) => {
    const something = list.some((x) => DO.includes(x)), table = list.some((x) => food.includes(x));
    if (list.length >= 2 && something && table) out.push(list);
    if (list.length >= Math.min(4, Math.ceil(hours / 1.1))) return;
    for (const x of roles) {
      if (food.includes(x) && x !== "drink" && list.includes(x)) continue; // one lunch, one coffee, one dinner
      if (list.filter((y) => y === x).length >= 2 || (x === "outside" && list.includes(x))) continue;
      const last = list.at(-1);
      if (last && food.includes(last) && food.includes(x) && !(last === "dinner" && x === "drink") && x !== "drink") continue;
      if ((x === "dinner" || x === "lunch" || x === "coffee") && list.includes("drink")) continue;
      grow([...list, x]);
    }
  };
  grow([]);
  return out;
}

const level = { low: 0, medium: 1, high: 2 };
export function rate(p: Place, role: Role, r: Request): number {
  const base = fit(p, role, r.occasion);
  if (!base) return 0;
  let s = base;
  if (p.guide) s += 1.5; // somebody recommended it
  if (p.hours && p.guide?.hours) s += 0.3; // two sources for the hours
  if ((p.edited ?? "") >= "2026" || (p.guide?.edited ?? "") >= "2026") s += 0.4; // looked at this year
  if (p.checked?.hours) s += 1; // hours confirmed on the place's own website
  if (["dinner", "lunch", "coffee", "drink"].includes(role)) {
    const price = priceLevel(p);
    if (!price) s -= role === "coffee" || role === "drink" ? 0 : 0.7;
    else { const gap = level[price] - level[r.budget]; if (gap > 0) return 0; s += gap === 0 ? 0.8 : 0; }
  }
  return s;
}

const BEFORE_CLOSING: Partial<Record<Role, number>> = { lunch: 15, dinner: 15, coffee: 15, see: 15, play: 15 };
/** A number from 0 to 1 that is always the same for the same place and request. */
function chance(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}
const SEEN = 4; // what a place loses when it was in a plan the person did not want
/** For children some places have other hours than for adults. */
const forChildren = (p: Place): Place => p.checked?.children ? { ...p, checked: { ...p.checked, hours: p.checked.children } } : p;
const LUCK = 2;
const EMPTY_WINDOW = 45; // at most this many unplanned minutes at the end
export function makePlan(places: Place[], r: Request, isOpen: IsOpen, options: { perRole?: number; walk?: Walk; avoid?: Set<string> } = {}): Plan | null {
  const { perRole = 45, walk: minutes = walkMinutes, avoid } = options;
  if (r.occasion === "family") places = places.map(forChildren);
  const roles = [...new Set(recipes(r).flat())];
  const candidates = new Map(roles.map((role) => [role, places
    .map((p) => ({ p, s: rate(p, role, r) })).filter((x) => x.s > 1)
    .map(({ p, s }) => ({ p, s: s + LUCK * chance(`${p.id}${r.occasion}${r.from.getTime()}`) - (avoid?.has(p.id) ? SEEN : 0) }))
    .filter((x) => x.p.hours || x.p.checked?.hours || role === "outside").sort((a, b) => b.s - a.s).slice(0, perRole)]));
  // whole numbers as keys: this is asked hundreds of thousands of times
  const start = r.from.getTime(), number = new Map([...new Set([...candidates.values()].flat().map((x) => x.p))].map((p, i) => [p, i]));
  const open = new Map<number, boolean>();
  const check = (p: Place, from: number, to: number) => {
    const key = (number.get(p)! * 2000 + (from - start) / MIN) * 2000 + (to - start) / MIN; let v = open.get(key);
    if (v === undefined) open.set(key, (v = isOpen(p, new Date(from), new Date(to))));
    return v;
  };
  const end = r.to.getTime(); let best: Plan | null = null;
  const first = r.from.getHours() + r.from.getMinutes() / 60, hourOf = (t: number) => (first + (t - r.from.getTime()) / 3_600_000) % 24;
  const walks = new Map<number, number>();
  const onFoot = (a: Place, b: Place) => { const k = number.get(a)! * 2000 + number.get(b)!; let v = walks.get(k); if (v === undefined) walks.set(k, (v = minutes(a, b))); return v; };

  // the best a recipe could reach, so that good ones come first and hopeless ones are never tried
  const top = (role: Role) => candidates.get(role)![0]?.s ?? -Infinity;
  const bonus = (recipe: Role[]) => recipe.length * 0.25 + new Set(recipe).size * 0.3;
  const ideal = (recipe: Role[]) => recipe.reduce((n, x) => n + top(x), 0) / recipe.length + bonus(recipe);
  for (const recipe of recipes(r).sort((a, b) => ideal(b) - ideal(a))) {
    const extra = bonus(recipe), rest = recipe.map((_, i) => recipe.slice(i).reduce((n, x) => n + top(x), 0));
    const spare = recipe.map((_, i) => recipe.slice(i + 1).reduce((n, x) => n + LENGTH[x][0], 0) * MIN);
    const seen = new Map<number, number[]>();
    const step = (i: number, at: number, stops: Stop[], score: number) => {
      if (i > 1) { // three better ways to be here at this time are enough
        const lunch = stops.find((x) => x.role === "lunch"), here = ((i * 2000 + number.get(stops.at(-1)!.place)!) * 2000 + (at - start) / MIN) * 2000 + (lunch ? (lunch.to.getTime() - start) / MIN : 1999), others = seen.get(here) ?? [];
        if (others.length >= 3 && others[2] >= score) return;
        seen.set(here, [...others, score].sort((a, b) => b - a).slice(0, 3));
      }
      if (i === recipe.length) {
        const idle = (end - at) / MIN;
        if (idle > EMPTY_WINDOW) return;
        const total = score / recipe.length + extra - idle / 60;
        if (!best || total > best.score) best = { stops: [...stops], score: total };
        return;
      }
      const role = recipe[i], window = WINDOW[role], last = stops.at(-1)?.place;
      const limit = best ? (best as Plan).score : -Infinity;
      const ceiling = (score + rest[i]) / recipe.length + extra;
      if (ceiling <= limit) return;
      for (const { p, s } of candidates.get(role)!) {
        if ((score + s + (rest[i + 1] ?? 0)) / recipe.length + extra <= limit) break;
        if (stops.some((x) => x.place.id === p.id)) continue;
        const walk = last ? onFoot(last, p) : 0;
        if (walk > MAX_WALK) continue;
        const lunch = role === "dinner" ? stops.find((x) => x.role === "lunch") : undefined;
        if (lunch && lunch.place.facts?.food === p.facts?.food) continue;
        const from = last ? Math.ceil((at + walk * MIN) / (5 * MIN)) * 5 * MIN : at;
        if (lunch && from - lunch.to.getTime() < 180 * MIN) continue;
        if (window && (hourOf(from) < window[0] || hourOf(from) > window[1]) && !(role === "drink" && hourOf(from) < 3)) continue;
        const [shortest, longest] = lengthOf(p, role);
        for (let length = shortest; length <= longest; length += 15) {
          const to = from + length * MIN;
          if (to + spare[i] > end || !check(p, from, to + (BEFORE_CLOSING[role] ?? 0) * MIN)) break;
          stops.push({ place: p, role, from: new Date(from), to: new Date(to), walk });
          step(i + 1, to, stops, score + s - walk / 20);
          stops.pop();
        }
      }
    };
    step(0, r.from.getTime(), [], 0);
  }
  return best;
}

/** Other places for one stop of a plan, the best first. The other stops stay and keep their end; only walks and starts change. */
export function otherStops(plan: Stop[], at: number, places: Place[], r: Request, isOpen: IsOpen, minutes: Walk = walkMinutes): Stop[][] {
  if (r.occasion === "family") places = places.map(forChildren);
  const { role } = plan[at], used = new Set(plan.map((s) => s.place.id));
  const roles = DO.includes(role) ? DO : [role]; // something to see can become something to do
  const list = places.filter((p) => !used.has(p.id)).map((p) => roles.filter((x) => p.hours || p.checked?.hours || x === "outside").map((x) => ({ p, role: x, s: rate(p, x, r) })).sort((a, b) => b.s - a.s)[0]).filter((x) => x?.s > 1);
  return list.sort((a, b) => b.s - a.s).flatMap(({ p, role }) => {
    const next = retime(plan.map((s, i) => (i === at ? { ...s, place: p, role } : s)), r, isOpen, minutes);
    return next ? [next] : [];
  });
}

/** Works out the walks and the start of every stop again. Null when something no longer fits. */
export function retime(stops: Stop[], r: Request, isOpen: IsOpen, minutes: Walk = walkMinutes): Stop[] | null {
  const out: Stop[] = [];
  for (const s of stops) {
    const last = out.at(-1), walk = last ? minutes(last.place, s.place) : 0, step = 5 * MIN;
    const from = last ? new Date(Math.ceil((last.to.getTime() + walk * MIN) / step) * step) : r.from;
    const long = (s.to.getTime() - from.getTime()) / MIN;
    // five minutes less than usual is fine when a longer walk takes them
    if (walk > MAX_WALK || long < lengthOf(s.place, s.role)[0] - 5 || !isOpen(r.occasion === "family" ? forChildren(s.place) : s.place, from, new Date(+s.to + (BEFORE_CLOSING[s.role] ?? 0) * MIN))) return null;
    out.push({ ...s, from, walk });
  }
  const foods = out.filter((s) => s.role === "lunch" || s.role === "dinner").map((s) => s.place.facts?.food);
  return foods.length === 2 && foods[0] === foods[1] ? null : out;
}
