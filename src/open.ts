import OpeningHours from "opening_hours";
import type { IsOpen, Place } from "./planner.ts";

const SUN = "sunrise-sunset";
const DAYS = ["su", "mo", "tu", "we", "th", "fr", "sa"];
/** "Closed Mondays and Tuesdays" in the guide: the only part of such a text that is used. */
export function closedOn(text: string, day: number): boolean {
  const list = /closed (?:on )?((?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*(?:, | and | & | )?)+)/i.exec(text)?.[1] ?? "";
  return list.toLowerCase().split(/, | and | & | /).some((w) => w.startsWith(DAYS[day]));
}
/** Opening hours with Danish public holidays. Hours that cannot be read count as closed. */
export function openChecker(lat: number, lon: number): IsOpen {
  const where = { lat, lon, address: { country_code: "dk", state: "Region Midtjylland" } };
  const read = new Map<string, OpeningHours | null>();
  const covers = (hours: string, from: Date, to: Date) => {
    if (!read.has(hours)) { try { read.set(hours, new OpeningHours(hours, where as never)); } catch { read.set(hours, null); } }
    const oh = read.get(hours);
    if (!oh || oh.getUnknown(from) || !oh.getState(from)) return false;
    const change = oh.getNextChange(from);
    return !change || change >= to;
  };
  return (p: Place, from, to) => {
    const outside = ["park", "garden", "beach", "playground"].includes(p.kind);
    if (outside && !covers(SUN, from, to)) return false; // nobody wants a dark park
    if (p.checked?.hours) return covers(p.checked.hours, from, to); // the place's own website beats the map and the guide
    if (closedOn(p.guide?.hoursText ?? "", from.getDay())) return false;
    const all = [p.hours, p.guide?.hours].filter(Boolean) as string[];
    return all.length ? all.every((h) => covers(h, from, to)) : outside;
  };
}
