// A plan as the end of a link: day / hours / company / budget / then every stop with its role, place and end,
// or "mine" and the places that somebody picked.
import type { Budget, Occasion, Request, Role, Stop } from "./planner.ts";

const WHO = ["date", "friends", "family"], COST = ["low", "medium", "high"], ROLES = ["see", "play", "outside", "lunch", "coffee", "dinner", "drink"];
const two = (n: number) => String(n).padStart(2, "0");
const short = (id: string) => id.replace(/^(node|way|relation)\/(?=\d)/, (_, k) => k[0]), long = (s: string) => s.replace(/^([nwr])(?=\d+$)/, (k) => ({ n: "node/", w: "way/", r: "relation/" })[k]!);
export type Shared = { request: Request; stops: { role: Role; id: string; to: Date }[]; mine?: string[] };

export function toHash(r: Request, stops: Stop[], mine?: string[]): string {
  const hours = Math.round((r.to.getTime() - r.from.getTime()) / 3_600_000), start = r.from.getHours();
  return [`${r.from.getFullYear()}-${two(r.from.getMonth() + 1)}-${two(r.from.getDate())}`, `${start}-${start + hours}`, r.occasion, r.budget,
    ...(mine ? ["mine", mine.map((id) => encodeURIComponent(short(id))).join(",")] : []), ...(mine ? [] : stops).map((s) => `${s.role}:${encodeURIComponent(short(s.place.id))}:${two(s.to.getHours())}${two(s.to.getMinutes())}`)].join("/");
}
/** Null when the link is not one of ours. */
export function fromHash(hash: string): Shared | null {
  const [day, hours, occasion, budget, ...rest] = hash.replace(/^#/, "").split("/");
  const d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day), h = /^(\d\d?)-(\d\d?)$/.exec(hours ?? "");
  if (!d || !h || !WHO.includes(occasion) || !COST.includes(budget)) return null;
  const [y, m, date, a, b] = [d[1], d[2], d[3], h[1], h[2]].map(Number), from = new Date(y, m - 1, date, a), to = new Date(y, m - 1, date, b);
  if (from.getMonth() !== m - 1 || a > 22 || b - a < 2 || b - a > 10) return null;
  const stops: Shared["stops"] = [], request: Request = { occasion: occasion as Occasion, budget: budget as Budget, from, to };
  if (rest[0] === "mine") try { return { request, stops, mine: (rest[1] ?? "").split(",").filter(Boolean).map((id) => long(decodeURIComponent(id))) }; } catch { return null; }
  for (const part of rest.filter(Boolean)) {
    const [role, id, end] = part.split(":"), t = /^([01]\d|2[0-3])([0-5]\d)$/.exec(end ?? "");
    if (!ROLES.includes(role) || !id || !t) return null;
    const at = new Date(y, m - 1, date, +t[1], +t[2]);
    if (at <= from) at.setDate(at.getDate() + 1); // after midnight
    try { stops.push({ role: role as Role, id: long(decodeURIComponent(id)), to: at }); } catch { return null; }
  }
  return { request, stops };
}
