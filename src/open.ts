import OpeningHours from "opening_hours";
import type { IsOpen, Place } from "./planner.ts";
import { daylight } from "./sun.ts";

const DAYS = ["su", "mo", "tu", "we", "th", "fr", "sa"];
/** "Closed Mondays and Tuesdays" in the guide: the only part of such a text that is used. */
export function closedOn(text: string, day: number): boolean {
  const list = /closed (?:on )?((?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*(?:, | and | & | )?)+)/i.exec(text)?.[1] ?? "";
  return list.toLowerCase().split(/, | and | & | /).some((w) => w.startsWith(DAYS[day]));
}
/** Opening hours with Danish public holidays. Hours that cannot be read count as closed. */
export const openChecker = (lat: number, lon: number): IsOpen => hoursReader(lat, lon).isOpen;
export function hoursReader(lat: number, lon: number): { isOpen: IsOpen; onDay: (p: Place, day: Date) => [from: Date, to: Date][] | null } {
  const where = { lat, lon, address: { country_code: "dk", state: "Region Midtjylland" } };
  const days = new Map<string, [number, number][]>();
  /** When these hours are open on the day of `t` and in the night after it. */
  const openOn = (hours: string, t: Date) => {
    const start = new Date(t.getFullYear(), t.getMonth(), t.getDate()), key = `${+start}|${hours}`;
    let list = days.get(key);
    if (!list) {
      try { list = new OpeningHours(hours, where as never).getOpenIntervals(start, new Date(+start + 36 * 3_600_000)).filter((x) => !x[2]).map((x) => [+x[0], +x[1]]); } catch { list = []; }
      days.set(key, list);
    }
    return list;
  };
  const covers = (hours: string, from: Date, to: Date) => openOn(hours, from).some(([a, b]) => a <= +from && b >= +to);
  const isOpen: IsOpen = (p, from, to) => {
    const outside = ["park", "garden", "beach", "playground"].includes(p.kind);
    if (outside && !(daylight(from) && daylight(to))) return false; // nobody wants a dark park
    if (p.checked?.hours) return covers(p.checked.hours, from, to); // the place's own website beats the map and the guide
    if (closedOn(p.guide?.hoursText ?? "", from.getDay())) return false;
    const all = [p.hours, p.guide?.hours].filter(Boolean) as string[];
    return all.length ? all.every((h) => covers(h, from, to)) : outside;
  };
  /** When a place is open on one day: empty is closed, null is not known. */
  const onDay = (p: Place, day: Date) => {
    const hours = p.checked?.hours ?? p.hours ?? p.guide?.hours; if (!hours) return null;
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    return openOn(hours, day).filter(([a]) => a < +next).map(([a, b]) => [new Date(a), new Date(b)] as [Date, Date]);
  };
  return { isOpen, onDay };
}
