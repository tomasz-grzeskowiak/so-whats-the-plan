// A plan made of places that somebody picked: the best order, with the opening hours, the walks and the time there is.
import type { IsOpen, Place, Request, Role, Stop, Walk } from "./planner.ts";
import { rate } from "./planner.ts";

export const MOST = 8; // more places than this do not fit in a day out, and every order has to be tried
const MIN = 60_000, STEP = 5 * MIN;
export type Pick = Place & { stay: [shortest: number, usual: number]; list: string; always: boolean };
export type Mine = { stops: Stop[]; left: { place: Pick; why: "closed" | "time" }[]; free: number };

/** Open, as far as anybody knows: a place without hours counts as open, and the website says that the hours are not known. */
export const maybeOpen = (isOpen: IsOpen): IsOpen => (p, from, to) =>
  (p as Pick).always || !(p.hours || p.checked?.hours || p.guide?.hours) || isOpen(p, from, to);

/** Meals at meal times and drinks later: minutes of walking a better time is worth. */
function timing(p: Pick, hour: number) {
  if (p.list === "eat") return (hour >= 11 && hour < 14) || (hour >= 17 && hour < 20.5) ? 0 : 50;
  if (p.list === "drink") return hour >= 19 || hour < 4 ? 0 : hour >= 16 ? 6 : 25;
  if (p.kind === "nightclub") return hour >= 21 || hour < 4 ? 0 : 40;
  return p.list === "night" && hour < 17 ? 10 : 0;
}

export function planMine(picks: Pick[], r: Request, isOpen: IsOpen, walk: Walk): Mine {
  const open = maybeOpen(isOpen), start = +r.from, end = +r.to, known = new Map<string, number>();
  /** The first start from `at` on when the place is open for the whole visit; Infinity when there is none. */
  const entry = (p: Pick, at: number, stay: number) => {
    const key = `${p.id}|${at}|${stay}`; let v = known.get(key);
    if (v === undefined) {
      v = Infinity;
      for (let t = at; t + stay * MIN <= end; t += t % (15 * MIN) ? STEP : 15 * MIN) if (open(p, new Date(t), new Date(t + stay * MIN))) { v = t; break; }
      known.set(key, v);
    }
    return v;
  };
  const hourOf = (t: number) => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
  const arrive = (from: Pick | undefined, p: Pick, at: number) => (from ? Math.ceil((at + walk(from, p) * MIN) / STEP) * STEP : at);

  /** A restaurant can also wait for the next meal time. */
  const mealTime = (p: Pick, t: number) => { if (p.list !== "eat" || !timing(p, hourOf(t))) return null; const d = new Date(t); d.setHours(hourOf(t) < 11 ? 11 : 17, 0); return +d > t ? +d : null; };
  type Turn = { p: Pick; after: number };
  let best: { order: Turn[]; cost: number } = { order: [], cost: Infinity };
  const go = (order: Turn[], rest: Pick[], at: number, cost: number) => {
    if (order.length > best.order.length || (order.length === best.order.length && cost < best.cost)) best = { order: [...order], cost };
    if (order.length + rest.length < best.order.length || (order.length + rest.length === best.order.length && cost >= best.cost)) return;
    for (const p of rest) {
      const last = order.at(-1)?.p, there = arrive(last, p, at), first = entry(p, there, p.stay[0]), meal = first === Infinity ? null : mealTime(p, first);
      for (const after of meal ? [0, meal] : [0]) {
        const from = after ? entry(p, after, p.stay[0]) : first; if (from === Infinity) continue;
        go([...order, { p, after }], rest.filter((x) => x !== p), from + p.stay[0] * MIN, cost + (last ? walk(last, p) : 0) + (from - there) / MIN / 2 + timing(p, hourOf(from)));
      }
    }
  };
  go([], picks, start, 0);

  const schedule = (stays: number[]): Stop[] | null => {
    const out: Stop[] = [];
    for (const [i, { p, after }] of best.order.entries()) {
      const last = best.order[i - 1]?.p, from = entry(p, Math.max(after, arrive(last, p, out.length ? +out.at(-1)!.to : start)), stays[i]);
      if (from === Infinity) return null;
      out.push({ place: p, role: roleAt(p, hourOf(from)), from: new Date(from), to: new Date(from + stays[i] * MIN), walk: last ? walk(last, p) : 0 });
    }
    return out;
  };
  // the time that is left goes to longer visits, a little to each
  const stays = best.order.map(({ p }) => p.stay[0]); let stops = schedule(stays) ?? [];
  for (let more = true; more;) {
    more = false;
    for (const [i, { p }] of best.order.entries()) if (stays[i] + 5 <= p.stay[1]) {
      stays[i] += 5; const next = schedule(stays);
      if (next) { stops = next; more = true; } else stays[i] -= 5;
    }
  }
  const left = picks.filter((p) => !best.order.some((x) => x.p === p)).map((place) => ({ place, why: entry(place, start, place.stay[0]) === Infinity ? "closed" as const : "time" as const }));
  return { stops, left, free: Math.max(0, ...gaps(stops, r).map((g) => g.minutes)) };
}
function roleAt(p: Pick, hour: number): Role {
  return p.list === "eat" ? (hour < 15.5 ? "lunch" : "dinner") : p.list === "cafe" ? "coffee" : p.list === "drink" || p.kind === "nightclub" ? "drink" : p.list === "out" ? "outside" : p.list === "sport" ? "play" : "see";
}
/** Time with nothing in it, before, between and after the stops. */
function gaps(stops: Stop[], r: Request) {
  const at = [...stops.map((s, i) => ({ from: i ? +stops[i - 1].to : +r.from, to: +s.from, walk: s.walk, before: stops[i - 1], after: s as Stop | undefined })), { from: stops.length ? +stops.at(-1)!.to : +r.from, to: +r.to, walk: 0, before: stops.at(-1), after: undefined }];
  return at.map((g) => ({ ...g, minutes: (g.to - g.from) / MIN - g.walk }));
}

/** Adds good places to the picks until the free time is gone. */
export function fillFree(picks: Pick[], all: Pick[], r: Request, isOpen: IsOpen, walk: Walk): Pick[] {
  let list = picks, now = planMine(list, r, isOpen, walk);
  for (let tries = 0; tries < MOST && list.length < MOST; tries++) {
    const gap = gaps(now.stops, r).sort((a, b) => b.minutes - a.minutes)[0];
    if (gap.minutes < 50) break;
    const hour = new Date(gap.from).getHours() + new Date(gap.from).getMinutes() / 60, has = new Set(now.stops.map((s) => s.role));
    const roles: Role[] = hour >= 16.5 && hour < 20.5 && !has.has("dinner") ? ["dinner"] : hour >= 10.75 && hour < 14 && !has.has("lunch") ? ["lunch"] : hour >= 20 && r.occasion !== "family" ? ["drink"] : has.has("coffee") || hour > 17 ? ["see", "play", "outside"] : ["see", "play", "coffee"];
    const options = all.filter((p) => !list.some((x) => x.id === p.id)).flatMap((p) => {
      const near = [gap.before, gap.after].filter((s) => s !== undefined).map((s) => walk(s.place, p)), s = Math.max(...roles.map((x) => rate(p, x, r)));
      return s > 1 && near.every((m) => m <= 15) && p.stay[0] <= gap.minutes && (p.hours || p.checked?.hours || p.always) ? [{ p, s: s - near.reduce((a, b) => a + b, 0) / 10 }] : [];
    }).sort((a, b) => b.s - a.s).slice(0, 12);
    const placed = now.stops.length; let found = false;
    for (const { p } of options) {
      const next = planMine([...list, p], r, isOpen, walk);
      if (next.stops.length > placed && next.stops.some((s) => s.place.id === p.id)) { list = [...list, p]; now = next; found = true; break; }
    }
    if (!found) break;
  }
  return list;
}
