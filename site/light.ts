// The city in the light of one moment: colours from the height of the sun, shadows from its direction.
import { sunAt } from "../src/sun.ts";

export type City = { sea: number[][]; water: number[][][]; green: number[][][]; river: number[][]; wide: number[][]; buildings: [number, ...number[][]][] };
export type View = { x: number; y: number; w: number; h: number };
type Rgb = [number, number, number];

// height of the sun in degrees: ground, roofs, shade, water, parks
const LIGHT: [number, ...string[]][] = [
  [38, "#e6ecf0", "#ffffff", "#9db2c5", "#79bfe6", "#b7d9b4"],
  [24, "#eee9d8", "#fffdf3", "#a9a5a8", "#83bdd8", "#c3d6a0"],
  [12, "#ffdf9e", "#fff6d8", "#c78b6b", "#86aec4", "#cdd18a"],
  [5, "#ffb27d", "#ffe2bd", "#a85a62", "#9a8fb5", "#c9ad6c"],
  [0, "#c98a97", "#f0bfae", "#7a4a78", "#6f64a0", "#a58a80"],
  [-4, "#665187", "#8d74a6", "#4b3a72", "#3b3a74", "#5a5a7c"],
  [-6, "#62549a", "#3a3169", "#3a3169", "#2a2b62", "#4c5280"],
  [-12, "#4a5494", "#1e2446", "#1e2446", "#12173a", "#33506e"], // at night the streets are lit and the houses are dark
];
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as Rgb;
const css = (c: Rgb) => `rgb(${c.map(Math.round).join(" ")})`;
const bright = (c: Rgb) => { const [r, g, b] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: Rgb, b: Rgb) => { const [x, y] = [bright(a), bright(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const best = (on: Rgb, list: string[]) => list.map(rgb).sort((a, b) => contrast(b, on) - contrast(a, on))[0];

export function coloursAt(up: number) {
  const i = Math.max(1, LIGHT.findIndex((l) => l[0] <= up) < 0 ? LIGHT.length - 1 : LIGHT.findIndex((l) => l[0] <= up)), a = LIGHT[i - 1], b = LIGHT[i];
  const k = Math.max(0, Math.min(1, (a[0] - up) / (a[0] - b[0])));
  const [ground, lit, shade, sea, green] = [1, 2, 3, 4, 5].map((n) => { const x = rgb(a[n] as string), y = rgb(b[n] as string); return x.map((v, j) => v + (y[j] - v) * k) as Rgb; });
  const way = contrast(rgb("#c4103a"), ground) > 3.2 ? rgb("#c4103a") : best(ground, ["#5a0326", "#ffd65c"]);
  return { ground, lit, shade, sea, green, ink: contrast(rgb("#16142b"), ground) > 4.6 ? rgb("#16142b") : best(ground, ["#000000", "#ffffff"]), way, num: contrast(rgb("#b80f3a"), lit) > 3.2 ? rgb("#b80f3a") : best(lit, ["#5e0428", "#ffd65c"]) };
}
/** The colours of the whole outing, for the slider. */
export const track = (from: Date, to: Date) => `linear-gradient(90deg,${Array.from({ length: 13 }, (_, i) => css(coloursAt(sunAt(new Date(+from + ((+to - +from) * i) / 12)).up).ground)).join(",")})`;

export function painter(canvas: HTMLCanvasElement, city: City) {
  const c = canvas.getContext("2d")!;
  const add = (p: Path2D, f: number[], close = true) => { p.moveTo(f[0], f[1]); for (let i = 2; i < f.length; i += 2) p.lineTo(f[i], f[i + 1]); if (close) p.closePath(); };
  const make = (lists: number[][], close = true) => { const p = new Path2D(); lists.forEach((f) => add(p, f, close)); return p; };
  const flat = { sea: make(city.sea), water: make(city.water.flat()), green: make(city.green.flat()), river: make(city.river, false), wide: make(city.wide, false) };
  const boxes = city.buildings.map(([, r]) => { let a = Infinity, b = Infinity, d = -Infinity, e = -Infinity; const f = r as number[]; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); d = Math.max(d, f[i]); b = Math.min(b, f[i + 1]); e = Math.max(e, f[i + 1]); } return [a, b, d, e]; });
  let view: View = { x: 0, y: 0, w: 1, h: 1 }, near: [number, ...number[][]][] = [], houses: Path2D[] = [], k = 1;

  return {
    /** Chooses the part of the map, in metres, and prepares the houses in and around it. */
    look(v: View) {
      view = v; const px = Math.min(2, devicePixelRatio || 1), m = 130;
      canvas.width = Math.round(canvas.clientWidth * px); canvas.height = Math.round(canvas.clientHeight * px); k = canvas.width / v.w;
      near = city.buildings.filter((_, i) => { const [a, b, d, e] = boxes[i]; return d > v.x - m && a < v.x + v.w + m && e > v.y - m && b < v.y + v.h + m; });
      houses = Array.from({ length: Math.ceil(near.length / 40) }, (_, i) => make(near.slice(i * 40, i * 40 + 40).flatMap(([, ...r]) => r as number[][])));
    },
    paint(t: Date) {
      const { up, from } = sunAt(t), look = coloursAt(up), r = ((from + 180) * Math.PI) / 180;
      const fill = (p: Path2D, colour: string, rule: CanvasFillRule = "evenodd") => { c.fillStyle = colour; c.fill(p, rule); };
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = css(look.ground); c.fillRect(0, 0, canvas.width, canvas.height);
      c.setTransform(k, 0, 0, k, -view.x * k, -view.y * k); c.lineJoin = c.lineCap = "round";
      fill(flat.green, css(look.green));
      c.strokeStyle = css(look.ground); c.lineWidth = 12; c.stroke(flat.wide);
      fill(flat.sea, css(look.sea)); fill(flat.water, css(look.sea)); c.strokeStyle = css(look.sea); c.lineWidth = 11; c.stroke(flat.river);
      if (up > -1) { // direct light: every wall throws its own shadow. One small shape a house is much faster than one big shape.
        const slope = Math.tan((Math.max(up, 2) * Math.PI) / 180), k = Math.min(1, (up + 1) / 3);
        c.fillStyle = css(look.ground.map((v, i) => v + (look.shade[i] - v) * k) as Rgb);
        for (const [h, ...rings] of near) {
          const long = Math.min(90, h / slope), dx = Math.sin(r) * long, dy = -Math.cos(r) * long;
          c.beginPath();
          for (const f of rings as number[][]) {
            c.moveTo(f[0] + dx, f[1] + dy); for (let i = 2; i < f.length; i += 2) c.lineTo(f[i] + dx, f[i + 1] + dy); c.closePath();
            for (let i = 0; i < f.length; i += 2) {
              const j = (i + 2) % f.length, ax = f[i], ay = f[i + 1], bx = f[j], by = f[j + 1];
              if ((bx - ax) * dy - (by - ay) * dx <= 0) continue; // this wall's shadow lies under the house or the moved outline
              c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(bx + dx, by + dy); c.lineTo(ax + dx, ay + dy); c.closePath();
            }
          }
          c.fill("nonzero");
        }
      }
      c.fillStyle = css(look.lit); for (const p of houses) c.fill(p, "evenodd");
      if (up < 0 && up > -6) { c.globalAlpha = Math.min(1, -up / 4, (6 + up) / 2); c.strokeStyle = css(look.shade); c.lineWidth = 1.2; for (const p of houses) c.stroke(p); c.globalAlpha = 1; }
      const root = document.documentElement.style;
      for (const n of ["ground", "ink", "way", "num", "lit"] as const) root.setProperty(`--${n}`, css(look[n]));
      return up;
    },
  };
}
