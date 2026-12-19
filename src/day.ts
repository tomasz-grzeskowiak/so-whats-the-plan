// Days: which outing to show first, and which days are public holidays in Denmark.
import { sunAt } from "./sun.ts";

/** Easter Sunday (Gauss, for the years 1900 to 2099). */
function easter(y: number) {
  const d = (19 * (y % 19) + 24) % 30, e = (2 * (y % 4) + 4 * (y % 7) + 6 * d + 5) % 7, n = 22 + d + e;
  return new Date(y, 2, (d === 29 && e === 6) || (d === 28 && e === 6 && y % 19 > 10) ? n - 7 : n);
}
/** Public holidays, and the days around Christmas when most places keep other hours. */
export function holiday(t: Date): string | null {
  const fixed = ({ "1-1": "New Year's Day", "6-5": "Constitution Day", "12-24": "Christmas Eve", "12-25": "Christmas Day", "12-26": "the second day of Christmas", "12-31": "New Year's Eve" } as Record<string, string>)[`${t.getMonth() + 1}-${t.getDate()}`];
  if (fixed) return fixed;
  const e = easter(t.getFullYear()), after = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime() - e.getTime()) / 864e5);
  return ({ [-3]: "Maundy Thursday", [-2]: "Good Friday", 0: "Easter Sunday", 1: "Easter Monday", 39: "Ascension Day", 49: "Whit Sunday", 50: "Whit Monday" } as Record<number, string>)[after] ?? null;
}
/** The next ordinary day, with five hours around sunset, so that the light on the map changes. */
export function firstOuting(now: Date): { from: Date; to: Date } {
  for (let i = 0; ; i++) {
    const at = (h: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h);
    let sunset = 12; while (sunAt(at(sunset)).up > 0) sunset++;
    const start = Math.max(12, Math.min(17, sunset - 4));
    if (at(start) > now && !holiday(at(start))) return { from: at(start), to: at(start + 5) };
  }
}
