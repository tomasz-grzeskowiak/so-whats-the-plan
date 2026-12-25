// The lists on the website: which list a place belongs to, what it is called, and how long people usually stay.
import type { Place } from "./planner.ts";

export const LISTS = [
  { id: "see", name: "Museums & sights", colour: "#7a3ff2" },
  { id: "night", name: "Shows & clubs", colour: "#d6217f" },
  { id: "eat", name: "Restaurants", colour: "#d9480f" },
  { id: "cafe", name: "Cafés & sweets", colour: "#946200" },
  { id: "drink", name: "Bars", colour: "#0b7285" },
  { id: "out", name: "Parks & squares", colour: "#2b8a3e" },
  { id: "art", name: "Statues & street art", colour: "#1c4ed8" },
  { id: "sport", name: "Sport & games", colour: "#b3201f" },
  { id: "shop", name: "Small shops", colour: "#495057" },
] as const;
export type List = (typeof LISTS)[number]["id"];

// kind -> list, label, shortest visit, usual visit (minutes)
const KINDS: Record<string, [List, string, number, number]> = {
  museum: ["see", "Museum", 60, 90], gallery: ["see", "Gallery", 30, 45], attraction: ["see", "Sight", 20, 30], viewpoint: ["see", "Viewpoint", 30, 60], aquarium: ["see", "Aquarium", 45, 60],
  library: ["see", "Library", 30, 45], place_of_worship: ["see", "Church or temple", 20, 30], castle: ["see", "Castle", 45, 60], ruins: ["see", "Ruins", 15, 20], city_gate: ["see", "City gate", 10, 15], sight: ["see", "Sight", 20, 30],
  cinema: ["night", "Cinema", 120, 150], theatre: ["night", "Theatre", 120, 150], music_venue: ["night", "Live music", 120, 150], arts_centre: ["night", "Concert and arts centre", 90, 120], nightclub: ["night", "Club", 90, 150], casino: ["night", "Casino", 60, 90],
  restaurant: ["eat", "Restaurant", 75, 90], food_court: ["eat", "Food hall", 45, 75], fast_food: ["eat", "Quick food", 30, 45], marketplace: ["eat", "Market", 30, 45],
  cafe: ["cafe", "Café", 40, 60], viewpoint_cafe: ["cafe", "Café with a view", 40, 60], bakery: ["cafe", "Bakery", 15, 20], pastry: ["cafe", "Pastry shop", 15, 20], ice_cream: ["cafe", "Ice cream", 15, 20], chocolate: ["cafe", "Chocolate shop", 15, 20], coffee: ["cafe", "Coffee shop", 15, 20], tea: ["cafe", "Tea shop", 15, 20],
  bar: ["drink", "Bar", 60, 90], pub: ["drink", "Pub", 60, 90],
  park: ["out", "Park", 30, 45], garden: ["out", "Garden", 15, 30], square: ["out", "Square", 10, 15], beach: ["out", "Beach", 45, 60], playground: ["out", "Playground", 30, 45], festival_grounds: ["out", "Open ground", 15, 20],
  sculpture: ["art", "Sculpture", 10, 10], statue: ["art", "Statue", 10, 10], bust: ["art", "Bust", 10, 10], mural: ["art", "Mural", 10, 10], street_art: ["art", "Street art", 10, 10], installation: ["art", "Installation", 10, 10], artwork: ["art", "Artwork", 10, 10], fountain: ["art", "Fountain", 10, 10], memorial: ["art", "Memorial", 10, 10],
  swimming: ["sport", "Swimming pool", 75, 90], bath: ["sport", "Harbour bath", 45, 75], climbing: ["sport", "Climbing", 75, 90], fitness_centre: ["sport", "Gym", 60, 75], sports_centre: ["sport", "Sport", 60, 90], miniature_golf: ["sport", "Minigolf", 45, 60], bowling: ["sport", "Bowling", 60, 75], yoga: ["sport", "Yoga", 60, 75], escape_game: ["sport", "Escape game", 75, 75], dance: ["sport", "Dance", 60, 75],
  books: ["shop", "Bookshop", 20, 30], second_hand: ["shop", "Second-hand shop", 20, 30], antiques: ["shop", "Antiques", 20, 30], music: ["shop", "Record shop", 20, 30], gift: ["shop", "Gift shop", 15, 20], toys: ["shop", "Toy shop", 15, 20], games: ["shop", "Game shop", 20, 30], art: ["shop", "Art shop", 20, 30],
};
const OPEN_AIR = new Set(["attraction", "ruins", "city_gate", "park", "garden", "square", "beach", "playground", "festival_grounds", "sculpture", "statue", "bust", "mural", "street_art", "installation", "artwork", "fountain", "memorial"]);

/** A finer kind than the map's own, from its tags and the chapter of the guide. Null for places that are in no list. */
export function kindOf(p: Pick<Place, "kind" | "name" | "tags" | "guide">): string | null {
  const sport = p.tags.sport ?? "", chapter = p.guide?.section ?? "";
  if (p.kind === "cooking_classes") return null;
  if (p.kind === "sports_centre") return /swimming/.test(sport) ? "swimming" : /climbing/.test(sport) ? "climbing" : /10pin|bowling/.test(sport) || /bowling/i.test(p.name) ? "bowling" : "sports_centre";
  if (p.kind === "fitness_centre" && /yoga/i.test(`${p.name} ${sport}`)) return "yoga";
  if (p.kind === "other") return /Swimming/.test(chapter) ? "bath" : /Sports/.test(chapter) ? "sports_centre" : /casino/i.test(p.name) ? "casino" : /market/i.test(p.name) ? "marketplace" : /Godsbanen/.test(p.name) ? "arts_centre" : /^See/.test(chapter) ? (/kirke/.test(p.name) ? "place_of_worship" : /Museum/.test(p.name) ? "museum" : "sight") : null;
  if (p.kind === "beach" && /swimming course/i.test(p.name)) return "bath";
  return p.kind in KINDS ? p.kind : null;
}
export const listOf = (kind: string): List => KINDS[kind][0];
export const labelOf = (kind: string) => KINDS[kind][1];
export const stayOf = (kind: string): [shortest: number, usual: number] => [KINDS[kind][2], KINDS[kind][3]];
/** Outside and never locked, so nobody has to look for opening hours. */
export const openAir = (kind: string) => OPEN_AIR.has(kind);
