import type { Facts } from "./planner.ts";

/** What the model wrote, with the words it based the answer on. */
export type RawFacts = Facts & { seats_quote?: string; quote?: string; quotesFound: boolean };

const ABOUT_SEATS = /seat|take-?\s?(away|out)|to go\b|not a caf/i;
const ONLY_AN_OPTION = /take-?\s?(away|out)\w*( menu)? (option|offered|available|possible)|(offers?|also) take-?\s?(away|out)/i;

/** "You cannot sit here" removes a place from the plans, so it has to be backed by words about seats or takeaway. */
export function checkFacts(raw: RawFacts): Facts {
  const q = raw.seats_quote ?? "";
  const doubtful = (raw.seats === "few" || raw.seats === "no") && (!ABOUT_SEATS.test(q) || ONLY_AN_OPTION.test(q));
  return { seats: doubtful ? "yes" : raw.seats, activity: raw.activity, food: raw.food, date: raw.date, children: raw.children };
}
