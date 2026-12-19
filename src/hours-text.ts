// Turns the free text in Wikivoyage ("Mon Thu 10:00-22:00; Fri Sat 10:00-00:00; closed Sundays")
// into OpenStreetMap opening hours. Anything unclear gives null: a wrong hour is worse than no hour.
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const DAY = "(?:mon|tue|wed|thu|fri|sat|sun|ma|tu|we|th|fr|sa|su)(?:day|sday|nesday|rsday|urday)?s?";
const TIME = "\\d{1,2}(?::\\d{2})?";
const RANGE = `${TIME}\\s*-\\s*${TIME}`;
const NOISE = /\b(open|every day( of the week)?|all year|and|the|kitchen|is|all|week|until)\b|[\s;,.:()&]+/g;

const dayIndex = (s: string) => ["mo", "tu", "we", "th", "fr", "sa", "su"].indexOf(s.slice(0, 2).replace("ma", "mo"));
const fill = (a: number, b: number) => { const out = [a]; while (a !== b) out.push((a = (a + 1) % 7)); return out; };
const clock = (t: string) => { const [h, m = "00"] = t.split(":"); return `${h.padStart(2, "0")}:${m}`; };

export function hoursFromText(text: string): string | null {
  let rest = text.toLowerCase().replace(/[–—]/g, "-").replace(/'s\b/g, "").replace(/\(\s*\d{1,2}:\d{2}\s*\)/g, " ");
  const closed = new Set<number>();
  rest = rest.replace(new RegExp(`closed(?: on)? (${DAY}(?:(?:,| and|\\s)+${DAY})*)`, "g"), (_, d) => {
    for (const m of d.matchAll(new RegExp(DAY, "g"))) closed.add(dayIndex(m[0]));
    return " ";
  });

  const parts: { days: number[]; loose?: number[]; times: string[] }[] = [];
  const pattern = new RegExp(`((?:${DAY}[\\s,]*(?:-\\s*${DAY}[\\s,]*)?)+|daily|every day|all days)?[\\s:(]*(${RANGE}(?:(?:\\s*(?:&|,|and)\\s*)${RANGE})*)`, "g");
  rest = rest.replace(pattern, (_, d: string | undefined, t: string) => {
    const times = [...t.matchAll(new RegExp(`(${TIME})\\s*-\\s*(${TIME})`, "g"))].map((m) => `${clock(m[1])}-${clock(m[2])}`);
    if (!d || /daily|every|all/.test(d)) { parts.push({ days: fill(0, 6).filter((x) => !closed.has(x)), times }); return " "; }
    const days: number[] = []; const singles: number[] = []; let ranges = 0;
    for (const m of d.matchAll(new RegExp(`(${DAY})(?:\\s*-\\s*(${DAY}))?`, "g"))) {
      if (m[2]) { days.push(...fill(dayIndex(m[1]), dayIndex(m[2]))); ranges++; }
      else { days.push(dayIndex(m[1])); singles.push(dayIndex(m[1])); }
    }
    // "Mon Thu" with a lost dash: two days that are not neighbours may mean a range or only those two.
    const unclear = !ranges && singles.length === 2 && !/,/.test(d) && (singles[0] + 1) % 7 !== singles[1];
    parts.push({ days, loose: unclear ? fill(singles[0], singles[1]) : undefined, times });
    return " ";
  });
  if (!parts.length || rest.replace(NOISE, "").length) return null;

  if (parts.some((p) => p.loose)) {
    // Read it as a range only when that explains every day of the week exactly once.
    const all = [...parts.flatMap((p) => p.loose ?? p.days), ...closed];
    if (all.length !== 7 || new Set(all).size !== 7) return null;
    for (const p of parts) p.days = p.loose ?? p.days;
  }
  if (parts.some((p) => p.days.some((d) => closed.has(d)))) return null; // the text contradicts itself
  if (parts.length > 1 && parts.some((p) => p.days.length === 7)) return null; // "daily" plus something else
  return parts.map((p) => `${p.days.map((d) => DAYS[d]).join(",")} ${p.times.join(",")}`).join("; ");
}
