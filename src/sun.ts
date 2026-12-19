// Where the sun stands over Aarhus. Dates are wall-clock times in Aarhus, whatever the time zone of the visitor.
const RAD = Math.PI / 180, LAT = 56.156, LON = 10.205;
const zone = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Copenhagen", hour: "numeric", hourCycle: "h23", day: "numeric" });

/** The real moment of a wall-clock time in Aarhus, in milliseconds. */
export function momentOf(t: Date): number {
  const utc = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes());
  for (const hours of [1, 2]) { // winter time, summer time
    const at = utc - hours * 3_600_000, part = Object.fromEntries(zone.formatToParts(at).map((p) => [p.type, +p.value]));
    if (part.hour === t.getHours() && part.day === t.getDate()) return at;
  }
  return utc - 3_600_000;
}
/** Degrees above the horizon, and the direction in degrees from the north. */
export function sunAt(t: Date): { up: number; from: number } {
  const d = momentOf(t) / 864e5 + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD, lat = LAT * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l)), ha = (280.46062 + 360.98564737 * d + LON) * RAD - ra;
  return {
    up: Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)) / RAD,
    from: (Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha)) / RAD + 360) % 360,
  };
}
/** Between sunrise and sunset. */
export const daylight = (t: Date) => sunAt(t).up > -0.83;
