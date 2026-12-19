// Joins the places with what the model read and with the hours that were checked by hand.
import { checkFacts, type RawFacts } from "./facts.ts";
import type { Place } from "./planner.ts";

export type Checked = { name: string; hours: string | null; children?: string; page: string; note?: string };

export function joinPlaces(places: Place[], facts: Record<string, RawFacts>, checked: { on: string; places: Record<string, Checked> }): Place[] {
  return places.map((p) => {
    const f = facts[p.id], c = checked.places[p.id];
    return { ...p, ...(f && { facts: checkFacts(f) }), ...(c && { checked: { ...c, on: checked.on } }) };
  });
}
