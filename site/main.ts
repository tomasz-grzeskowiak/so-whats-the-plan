import "@fontsource-variable/schibsted-grotesk";
import cityUrl from "./data/city.json?url";
import { firstOuting, holiday } from "../src/day.ts";
import { openChecker } from "../src/open.ts";
import { makePlan, otherStops, retime, type Place, type Request, type Stop } from "../src/planner.ts";
import { fromHash, toHash, type Shared } from "../src/share.ts";
import { walker, type Point, type Streets, type Way } from "../src/streets.ts";
import { sunAt } from "../src/sun.ts";
import { painter, track, type City } from "./light.ts";

type Spot = Place & { at: Point; text?: string; price?: string };
type Data = { size: Point; places: Spot[]; minutes: number[][]; streets: Streets; map: City };
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const who = $<HTMLSelectElement>("who"), day = $<HTMLInputElement>("day"), from = $<HTMLSelectElement>("from"), to = $<HTMLSelectElement>("to"), budget = $<HTMLSelectElement>("budget"), hour = $<HTMLInputElement>("hour");
const list = $("list"), over = document.getElementById("over")!, MIN = 60_000;
const two = (n: number) => String(n).padStart(2, "0"), clock = (t: Date) => `${two(t.getHours())}:${two(t.getMinutes())}`;
const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const say = (text: string) => { $("say").textContent = text; };

const data = await fetch(cityUrl).then((r) => (r.ok ? (r.json() as Promise<Data>) : Promise.reject(new Error(String(r.status))))).catch((e) => { say("The map of the city did not load. Please try again in a moment."); throw e; });
const streets = walker(data.streets), isOpen = openChecker(56.156, 10.205), row = new Map(data.places.map((p, i) => [p.id, i]));
const onFoot = (a: Place, b: Place) => { const [i, j] = [row.get(a.id)!, row.get(b.id)!].sort((x, y) => x - y); return (i === j ? 1 : data.minutes[i][j - i - 1]) || Infinity; };
const paint = painter($<HTMLCanvasElement>("map"), data.map), byId = new Map(data.places.map((p) => [p.id, p]));

let request: Request, stops: Stop[] = [], ways: (Way | null)[] = [], shown = new Set<string>(), tried: Set<string>[] = [];

// ---- the form

const option = (h: number, text: string) => `<option value="${h}">${text} ${two(h % 24)}:00</option>`;
function fillHours(start: number, long: number) {
  from.innerHTML = Array.from({ length: 12 }, (_, i) => option(i + 9, "")).join("");
  from.value = String(start);
  to.innerHTML = Array.from({ length: 7 }, (_, i) => start + 2 + i).filter((h) => h <= 25).map((h) => option(h, "to")).join("");
  to.value = String(Math.min(start + long, 25));
}
function showRequest(r: Request) {
  who.value = r.occasion; budget.value = r.budget;
  day.value = `${r.from.getFullYear()}-${two(r.from.getMonth() + 1)}-${two(r.from.getDate())}`;
  fillHours(r.from.getHours(), Math.round((+r.to - +r.from) / 3_600_000));
}
function readRequest(): Request | null {
  const d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day.value); if (!d) return null;
  const at = (h: string) => new Date(+d[1], +d[2] - 1, +d[3], +h);
  return { occasion: who.value as Request["occasion"], budget: budget.value as Request["budget"], from: at(from.value), to: at(to.value) };
}

// ---- making and changing a plan

function plan(r: Request, avoid = new Set<string>()) {
  request = r;
  const found = makePlan(data.places, r, isOpen, { walk: onFoot, avoid });
  show(found?.stops ?? []);
  return found;
}
const COUNT = ["no", "one", "two", "three", "four"];
function note() {
  const day = holiday(request.from);
  if (!stops.length) say("Nothing open fits these hours. Try a longer outing, another day or another budget.");
  else say(`${request.from.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}: ${COUNT[stops.length]} stops and ${stops.reduce((n, s) => n + s.walk, 0)} minutes on foot.${day ? ` This is ${day}, and many places keep other hours then, so check each one before you go.` : ""}`);
}
function show(next: Stop[], keep?: number) {
  stops = next; ways = stops.map((s, i) => (i ? streets.way((stops[i - 1].place as Spot).at, (s.place as Spot).at) : null));
  if (keep === undefined) tried = stops.map((s) => new Set([s.place.id]));
  stops.forEach((s) => shown.add(s.place.id));
  history.replaceState(null, "", `#${toHash(request, stops)}`);
  hour.disabled = !stops.length; hour.min = "0"; hour.max = String((+request.to - +request.from) / MIN); hour.step = "5";
  hour.style.setProperty("--track", track(request.from, request.to));
  hour.value = String(keep === undefined ? 0 : (+stops[keep].from - +request.from) / MIN);
  note(); drawList(); drawMap();
}
function swap(i: number) {
  const all = otherStops(stops, i, data.places, request, isOpen, onFoot);
  let next = all.find((o) => !tried[i].has(o[i].place.id));
  if (!next && all.length) { tried[i] = new Set([stops[i].place.id]); next = all[0]; } // all seen: start again
  if (!next) return say("Nothing else is open and close enough at this time. Swap another stop, or ask for another plan.");
  tried[i].add(next[i].place.id); show(next, i);
  say(`Stop ${i + 1} is now ${next[i].place.name}.`);
}

// ---- the list

const KINDS: Record<string, string> = { fast_food: "Quick food", sports_centre: "Sports centre", escape_game: "Escape game", bowling_alley: "Bowling" };
function about(p: Spot) {
  if (p.text) return p.text;
  const guide = /^.{30,170}?[.!](?= |$)/.exec(p.guide?.text ?? "")?.[0]; if (guide) return guide;
  const kind = KINDS[p.kind] ?? p.kind[0].toUpperCase() + p.kind.slice(1).replaceAll("_", " "), food = p.tags.cuisine?.split(";").slice(0, 2).join(" and ").replaceAll("_", " ");
  return food ? `${kind}: ${food}.` : `${kind}.`;
}
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function hoursLink(p: Spot) {
  const link = (url: string, text: string) => `<a href="${safe(url)}" target="_blank" rel="noopener">${text}</a>`, web = /^https?:/.test(p.website ?? "") ? p.website! : `https://www.openstreetmap.org/${p.id}`;
  if (p.checked?.hours) { const [, m, d] = p.checked.on.split("-").map(Number); return link(p.checked.page, `Hours checked ${d} ${MONTHS[m - 1]}`); }
  return link(web, p.hours || p.guide?.hours ? "Hours not checked, look first" : "Open air");
}
function drawList() {
  list.innerHTML = stops.map((s, i) => {
    const p = s.place as Spot, price = p.price ?? (p.guide?.price ?? "").split(/[.;]/)[0].slice(0, 90);
    return `<li data-i="${i}"><span class="t">${clock(s.from)}</span><span class="u">until ${clock(s.to)}${i ? `, after ${s.walk} min on foot` : ""}</span><h2>${safe(p.name)}</h2><p>${safe(about(p))}</p>
      <div class="row">${price ? `<span>${safe(price)}</span>` : ""}${hoursLink(p)}<button type="button" aria-label="Swap ${safe(p.name)} for another place">Swap</button></div></li>`;
  }).join("");
}

// ---- the map

/** Fits the plan into the part of the map that nothing covers. */
function drawMap() {
  const box = over.getBoundingClientRect(), wide = innerWidth > 820, gap = wide ? { t: 120, r: 190, b: 120, l: Math.min(330, box.width * 0.27) } : { t: 44, r: 44, b: 178, l: 44 };
  const points = stops.length ? [...stops.map((s) => (s.place as Spot).at), ...ways.flatMap((w) => w?.line ?? [])] : [[1300, 1300], [2100, 2100]] as Point[];
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), [x, y, x2, y2] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const free = [box.width - gap.l - gap.r, box.height - gap.t - gap.b], k = Math.max((x2 - x) / free[0], (y2 - y) / free[1], 0.6); // metres a pixel
  const v = { x: (x + x2) / 2 - (gap.l + free[0] / 2) * k, y: (y + y2) / 2 - (gap.t + free[1] / 2) * k, w: box.width * k, h: box.height * k };
  over.setAttribute("viewBox", `${v.x} ${v.y} ${v.w} ${v.h}`); paint.look(v);
  const size = k * (wide ? 0.95 : 0.72);
  over.innerHTML = ways.map((w, i) => (w ? `<path class="way" data-i="${i}" style="stroke-width:${6 * k}" d="M${w.line.map((p) => p.join(" ")).join("L")}"/>` : "")).join("")
    + `<circle id="you" r="${8 * k}"/>` + stops.map((s, i) => `<g class="pin" data-i="${i}" transform="translate(${(s.place as Spot).at}) scale(${size})"><circle r="23"/><text y="9">${i + 1}</text></g>`).join("");
  light();
}
let on = -1;
function light() {
  const t = new Date(+request.from + +hour.value * MIN), up = paint.paint(t), later = sunAt(new Date(+t + 5 * MIN)).up > up;
  $("clock").textContent = clock(t);
  const words = up > 1.5 ? `sun ${Math.round(up)}° above the horizon` : up > -0.83 ? (later ? "the sun is rising" : "the sun is setting") : up > -8 ? (later ? "first light" : "dusk") : "dark outside";
  $("where").textContent = words; hour.setAttribute("aria-valuetext", `${clock(t)}, ${words}`);
  document.querySelector("meta[name=theme-color]")!.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--ground"));
  on = stops.findIndex((s) => t < s.to); if (on < 0) on = stops.length - 1;
  document.querySelectorAll<HTMLElement>("li,.pin").forEach((e) => e.classList.toggle("on", +e.dataset.i! === on));
  document.querySelectorAll<SVGPathElement>(".way").forEach((e) => e.classList.toggle("now", +e.dataset.i! === on));
  // between two stops a dot walks the way
  const you = document.getElementById("you"), way = over.querySelector<SVGPathElement>(".way.now"), s = stops[on], left = s ? (+s.from - +t) / MIN : 0, walking = Boolean(way && on && left > 0 && left < s.walk + 5);
  you?.setAttribute("visibility", walking ? "visible" : "hidden");
  if (walking) { const p = way!.getPointAtLength(way!.getTotalLength() * Math.max(0, Math.min(1, 1 - left / s.walk))); you!.setAttribute("cx", String(p.x)); you!.setAttribute("cy", String(p.y)); }
}
const go = (i: number) => { hour.value = String((+stops[i].from - +request.from) / MIN); light(); };

// ---- what people can do

$("ask").addEventListener("submit", (e) => e.preventDefault());
$("ask").addEventListener("change", (e) => {
  if (e.target === from) fillHours(+from.value, +to.value - request.from.getHours());
  const r = readRequest(); if (!r) return say("Please choose a day.");
  shown = new Set(); plan(r);
});
$("again").addEventListener("click", () => {
  const before = stops.map((s) => s.place.id).join();
  plan(request, shown);
  if (stops.length && stops.map((s) => s.place.id).join() === before) say("This is the only plan that fits these hours.");
});
$("share").addEventListener("click", async (e) => {
  const b = e.currentTarget as HTMLButtonElement;
  try { await navigator.clipboard.writeText(location.href); b.textContent = "Link copied"; } catch { say("The link to this plan is in the address bar. Copy it from there."); return; }
  setTimeout(() => (b.textContent = "Share"), 1800);
});
let waiting = 0;
hour.addEventListener("input", () => { cancelAnimationFrame(waiting); waiting = requestAnimationFrame(light); });
list.addEventListener("click", (e) => {
  const el = e.target as HTMLElement, li = el.closest("li"); if (!li || el.closest("a")) return;
  const i = +li.dataset.i!;
  if (el.closest("button")) { swap(i); list.children[i]?.querySelector("button")?.focus({ preventScroll: true }); } else go(i);
});
over.addEventListener("click", (e) => { const g = (e.target as Element).closest<SVGElement>(".pin"); if (g) go(+g.dataset.i!); });
let width = 0;
new ResizeObserver(() => { const w = over.clientWidth; if (stops.length && w !== width) { width = w; drawMap(); } }).observe(over);
addEventListener("hashchange", () => open(fromHash(location.hash)));

// ---- the start: the plan from the link, or the next ordinary day

function open(link: Shared | null) {
  const r = link?.request ?? { ...firstOuting(new Date()), occasion: "date" as const, budget: "medium" as const };
  shown = new Set(); request = r; showRequest(r);
  if (link?.stops.length) {
    const back = link.stops.map((s) => ({ role: s.role, place: byId.get(s.id)!, to: s.to, from: s.to, walk: 0 }));
    const ready = back.every((s) => s.place) && retime(back, r, isOpen, onFoot);
    if (ready) return show(ready);
    if (plan(r)) say("Something in this link is no longer open at that time, so here is a new plan for the same hours.");
    return;
  }
  plan(r);
}
open(fromHash(location.hash));
