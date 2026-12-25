// How one place is described: its words, its hours and its links.
import { LISTS, type List } from "../src/kinds.ts";
import type { Pick } from "../src/mine.ts";
import type { Point } from "../src/streets.ts";

export type Spot = Pick & { at: Point; list: List; label: string; text?: string; price?: string; said?: string };
export const two = (n: number) => String(n).padStart(2, "0");
export const clock = (t: Date) => `${two(t.getHours())}:${two(t.getMinutes())}`;
export const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const colourOf = (p: Spot) => LISTS.find((l) => l.id === p.list)!.colour;
const link = (url: string, text: string) => `<a href="${safe(url)}" target="_blank" rel="noopener">${text}</a>`;
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "Statue by Jens Jacob Bregnø", "Restaurant, italian and pizza" */
export function what(p: Spot) {
  const by = p.tags.artist_name, food = ["eat", "cafe"].includes(p.list) ? p.tags.cuisine?.split(";").slice(0, 2).join(" and ").replaceAll("_", " ") : "", sport = p.label === "Sport" ? p.tags.sport?.split(";")[0].replaceAll("_", " ") : "";
  return p.label + (by ? ` by ${by.split(/[;,] ?/).join(" and ")}` : food && food !== "coffee shop" ? `, ${food}` : sport && sport !== "multi" ? `, ${sport}` : "");
}
export const words = (p: Spot) => p.text ?? /^.{30,170}?[.!](?= |$)/.exec(p.guide?.text ?? "")?.[0] ?? p.said ?? "";
export const price = (p: Spot) => p.price ?? (p.guide?.price ?? "").split(/[.;]/)[0].slice(0, 90);

/** A small mark for the places that the Wikivoyage guide to Aarhus recommends. */
export const tip = (p: Spot) => (p.guide ? ' <span class="tip">Guide pick</span>' : "");
/** The place's own website when there is one, and always Google Maps. Art has no name there, so it gets its position. */
export function links(p: Spot) {
  const query = p.list === "art" ? `${p.lat.toFixed(6)},${p.lon.toFixed(6)}` : `${p.name}, Aarhus`;
  return (p.website && /^https?:/.test(p.website) ? link(p.website, "Website") : "") + link(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`, "Google Maps");
}
/** Where the hours come from, for a stop of a plan. */
export function source(p: Spot) {
  if (p.checked?.hours) { const [, m, d] = p.checked.on.split("-").map(Number); return link(p.checked.page, `Hours checked ${d} ${MONTHS[m - 1]}`); }
  return p.always ? "<span>Open air</span>" : `<span>${p.hours || p.guide?.hours ? "Hours not checked" : "Hours not known"}, look first</span>`;
}
/** The hours of one day in a few words. */
export function hoursText(p: Spot, hours: [Date, Date][] | null) {
  if (p.always) return "Open air";
  if (!hours) return "Hours not known";
  return hours.length ? `Open ${hours.map(([a, b]) => (+b - +a >= 24 * 3_600_000 ? "all day" : `${clock(a)}-${clock(b)}`)).join(" and ")}` : "Closed this day";
}
