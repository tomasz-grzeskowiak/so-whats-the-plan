import "@fontsource-variable/schibsted-grotesk";
import cityUrl from "./data/city.json?url";
import { firstOuting, holiday } from "../src/day.ts";
import { LISTS } from "../src/kinds.ts";
import { fillFree, maybeOpen, MOST, planMine, type Mine } from "../src/mine.ts";
import { hoursReader } from "../src/open.ts";
import { makePlan, otherStops, retime, type Place, type Request, type Stop } from "../src/planner.ts";
import { fromHash, toHash, type Shared } from "../src/share.ts";
import { walker, type Point, type Streets, type Way } from "../src/streets.ts";
import { sunAt } from "../src/sun.ts";
import { painter, track, type City } from "./light.ts";
import { clock, colourOf, hoursText, links, price, safe, source, tip, two, what, words, type Spot } from "./spot.ts";

type Data = { size: Point; planned: number; places: Spot[]; minutes: number[][]; streets: Streets; map: City };
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const who = $<HTMLSelectElement>("who"), day = $<HTMLInputElement>("day"), from = $<HTMLSelectElement>("from"), to = $<HTMLSelectElement>("to"), budget = $<HTMLSelectElement>("budget"), hour = $<HTMLInputElement>("hour");
const list = $("list"), over = document.getElementById("over")!, MIN = 60_000;
const say = (text: string) => { $("say").textContent = text; };

const data = await fetch(cityUrl).then((r) => (r.ok ? (r.json() as Promise<Data>) : Promise.reject(new Error(String(r.status))))).catch((e) => { say("The map of the city did not load. Please try again in a moment."); throw e; });
const streets = walker(data.streets), { isOpen, onDay } = hoursReader(56.156, 10.205), planned = data.places.slice(0, data.planned), row = new Map(planned.map((p, i) => [p.id, i]));
const onFoot = (a: Place, b: Place) => { const [i, j] = [row.get(a.id)!, row.get(b.id)!].sort((x, y) => x - y); return (i === j ? 1 : data.minutes[i][j - i - 1]) || Infinity; };
const paint = painter($<HTMLCanvasElement>("map"), data.map), byId = new Map(data.places.map((p) => [p.id, p]));

// walks between picked places can be longer than the planner's own
const far = walker(data.streets, 6000), known = new Map<string, number>();
const anyWalk = (a: Place, b: Place) => {
  const k = `${a.id}|${b.id}`; let v = known.get(k);
  if (v === undefined) { v = far.minutes((a as Spot).at, (b as Spot).at); known.set(k, v); known.set(`${b.id}|${a.id}`, v); }
  return v;
};

const LONGEST = 8 * 60 * MIN;
let request: Request, stops: Stop[] = [], ways: (Way | null)[] = [], shown = new Set<string>(), tried: Set<string>[] = [];
let picks: Spot[] = [], mine: Mine | null = null; // the picked places, and the plan made of them when that is the plan on the screen
let view: "plan" | "places" = "places";

// ---- the form

const option = (h: number, text: string) => `<option value="${h}">${text} ${two(h % 24)}:00</option>`;
function fillHours(start: number, long: number) {
  from.innerHTML = Array.from({ length: 12 }, (_, i) => option(i + 9, "")).join("");
  from.value = String(start);
  to.innerHTML = Array.from({ length: 9 }, (_, i) => start + 2 + i).filter((h) => h <= 25).map((h) => option(h, "")).join("");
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
  request = r; mine = null;
  // a longer day has too many possible plans to try them all
  const found = +r.to - +r.from > LONGEST ? null : makePlan(planned, r, isOpen, { walk: onFoot, avoid });
  show(found?.stops ?? []);
  return found;
}
/** Makes the plan of the picked places again, after any change. */
function planPicks(r: Request) {
  request = r; mine = planMine(picks, r, isOpen, anyWalk); show(mine.stops);
}
const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
function note() {
  const day = holiday(request.from), holidayNote = day ? ` This is ${day}, and many places keep other hours then, so check each one before you go.` : "", left = mine?.left ?? [];
  const without = (why: string) => left.filter((l) => l.why === why).map((l) => l.place.name).join(", ");
  const missing = (without("closed") && ` Closed at that time: ${without("closed")}.`) + (without("time") && ` No time left for: ${without("time")}.`);
  if (!stops.length) return say(mine ? `None of your picks fits these hours.${missing}` : +request.to - +request.from > LONGEST ? "That is a long day for an automatic plan. Choose fewer hours, or pick your own stops under All places." : "Nothing open fits these hours. Try a longer outing, another day or another budget.");
  const foot = stops.reduce((n, s) => n + s.walk, 0);
  say(`${request.from.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${mine ? ", your own picks" : ""}: ${COUNT[stops.length]} ${stops.length === 1 ? "stop" : "stops"}${stops.length > 1 ? ` and ${foot} minutes on foot` : ""}.${missing}${holidayNote}`);
}
function show(next: Stop[], keep?: number) {
  stops = next; ways = stops.map((s, i) => (i ? (mine ? far : streets).way((stops[i - 1].place as Spot).at, (s.place as Spot).at) : null));
  if (keep === undefined) tried = stops.map((s) => new Set([s.place.id]));
  stops.forEach((s) => shown.add(s.place.id));
  history.replaceState(null, "", `#${toHash(request, stops, mine ? picks.map((p) => p.id) : undefined)}`);
  if (!sharing.hidden) drawWays();
  hour.disabled = !stops.length; hour.min = "0"; hour.max = String((+request.to - +request.from) / MIN); hour.step = "5";
  hour.style.setProperty("--track", track(request.from, request.to));
  hour.value = String(keep === undefined ? 0 : (+stops[keep].from - +request.from) / MIN);
  $("fill").hidden = !mine || mine.free < 50 || picks.length >= MOST; $("again").textContent = mine ? "Plan it for me" : "Another plan";
  note(); drawList(); frame(); drawMap(); drawTray();
}
function swap(i: number) {
  const all = otherStops(stops, i, planned, request, isOpen, onFoot);
  let next = all.find((o) => !tried[i].has(o[i].place.id));
  if (!next && all.length) { tried[i] = new Set([stops[i].place.id]); next = all[0]; } // all seen: start again
  if (!next) return say("Nothing else is open and close enough at this time. Swap another stop, or ask for another plan.");
  tried[i].add(next[i].place.id); show(next, i);
  say(`Stop ${i + 1} is now ${next[i].place.name}.`);
}

// ---- the list of the plan

function drawList() {
  list.innerHTML = stops.map((s, i) => {
    const p = s.place as Spot, cost = price(p), waits = i ? Math.round((+s.from - +stops[i - 1].to) / MIN) - s.walk : 0;
    return `<li data-i="${i}"><span class="t">${clock(s.from)}</span><span class="u">until ${clock(s.to)}${i ? `, after ${s.walk} min on foot` : ""}${waits >= 20 ? ` and ${waits} min to spare` : ""}</span><h2>${safe(p.name)}</h2><p>${safe(words(p) || `${what(p)}.`)}</p>
      <div class="row">${cost ? `<span>${safe(cost)}</span>` : ""}${source(p)}<span class="links">${links(p)}</span><button type="button" aria-label="${mine ? `Remove ${safe(p.name)}` : `Swap ${safe(p.name)} for another place`}">${mine ? "Remove" : "Swap"}</button></div></li>`;
  }).join("");
}

// ---- the map

type Look = { x: number; y: number; k: number }; // the middle of the map in metres, and metres a pixel
let look: Look = { x: 1700, y: 1700, k: 2 }, drawn = look, chosen: Spot | null = null;
const wide = () => innerWidth > 820;
/** Moves the map so that the plan, or every place, is in the part that nothing covers. */
function frame(whole = false) {
  const box = over.getBoundingClientRect(), gap = whole ? (wide() ? { t: 90, r: 60, b: 80, l: 120 } : { t: 10, r: 10, b: 70, l: 10 }) : wide() ? { t: 120, r: 190, b: 120, l: Math.min(370, box.width * 0.29) } : { t: 44, r: 44, b: 178, l: 44 };
  const points: Point[] = whole || !stops.length ? [[700, 420], [2700, 2650]] : [...stops.map((s) => (s.place as Spot).at), ...ways.flatMap((w) => w?.line ?? [])];
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), [x, y, x2, y2] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const free = [box.width - gap.l - gap.r, box.height - gap.t - gap.b], k = Math.max((x2 - x) / free[0], (y2 - y) / free[1], 0.6);
  look = { k, x: (x + x2) / 2 + (box.width / 2 - gap.l - free[0] / 2) * k, y: (y + y2) / 2 + (box.height / 2 - gap.t - free[1] / 2) * k };
}
function move(to: Partial<Look>) {
  const next = { ...look, ...to }; look = { k: Math.max(0.25, Math.min(6, next.k)), x: Math.max(0, Math.min(data.size[0], next.x)), y: Math.max(0, Math.min(data.size[1], next.y)) };
  drawMap();
}
/** Zooms around a point of the screen, so that it stays where it is. */
function zoom(by: number, px = over.clientWidth / 2, py = over.clientHeight / 2) {
  const k = Math.max(0.25, Math.min(6, look.k * by)), dx = px - over.clientWidth / 2, dy = py - over.clientHeight / 2;
  move({ k, x: look.x + dx * (look.k - k), y: look.y + dy * (look.k - k) });
}
const canvas = $<HTMLCanvasElement>("map");
function drawMap() {
  over.style.transform = canvas.style.transform = ""; drawn = look;
  const k = look.k, w = over.clientWidth * k, h = over.clientHeight * k, x = look.x - w / 2, y = look.y - h / 2, size = k * (wide() ? 0.95 : 0.72) * (view === "places" ? 0.62 : 1);
  over.setAttribute("viewBox", `${x} ${y} ${w} ${h}`); paint.look({ x, y, w, h });
  const r = Math.max(4.2, Math.min(9, 9 / k)) * k, near = (p: Spot) => p.at[0] > x - 20 && p.at[0] < x + w + 20 && p.at[1] > y - 20 && p.at[1] < y + h + 20;
  const dots = view === "places" ? (chosen ? [...found.filter((p) => p !== chosen), chosen] : found).filter(near).map((p) => `<circle class="dot${picks.includes(p) ? " mine" : ""}" cx="${p.at[0]}" cy="${p.at[1]}" r="${(r * (picks.includes(p) ? 1.5 : 1)).toFixed(1)}" fill="${colourOf(p)}" stroke-width="${(1.6 * k).toFixed(1)}"/>`).join("") : "";
  over.innerHTML = ways.map((w, i) => (w ? `<path class="way" data-i="${i}" style="stroke-width:${6 * k}" d="M${w.line.map((p) => p.join(" ")).join("L")}"/>` : "")).join("") + dots
    + `<circle id="you" r="${8 * k}"/>` + stops.map((s, i) => `<g class="pin" data-i="${i}" transform="translate(${(s.place as Spot).at}) scale(${size})"><circle r="23"/><text y="9">${i + 1}</text></g>`).join("")
    + (chosen && view === "places" ? `<circle class="ring" cx="${chosen.at[0]}" cy="${chosen.at[1]}" r="${r + 7 * k}" stroke-width="${3.5 * k}"/>` : "");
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
  document.querySelectorAll<HTMLElement>("#list li,.pin").forEach((e) => e.classList.toggle("on", +e.dataset.i! === on));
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
  shown = new Set(); if (mine) planPicks(r); else plan(r);
  if (view === "places") drawPlaces();
});
$("again").addEventListener("click", () => {
  if (mine) { shown = new Set(); plan(request); return; }
  const before = stops.map((s) => s.place.id).join();
  plan(request, shown);
  if (stops.length && stops.map((s) => s.place.id).join() === before) say("This is the only plan that fits these hours.");
});
$("fill").addEventListener("click", () => {
  const before = picks.length; picks = fillFree(picks, planned, request, isOpen, anyWalk) as Spot[]; planPicks(request);
  if (picks.length === before) say("Nothing good is open and near enough for the time that is left.");
});
// ---- sharing: the plan in a few words and its link, by message, e-mail, WhatsApp or Facebook

const sharing = $("ways"), phone = matchMedia("(pointer: coarse)").matches;
function shareText() {
  const d = request.from.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return stops.length ? `So, what's the plan? ${d} in Aarhus: ${stops.map((s) => `${clock(s.from)} ${s.place.name}`).join(", ")}.` : "So, what's the plan? An outing in Aarhus.";
}
function drawWays() {
  const e = encodeURIComponent, url = location.href, both = `${shareText()}\n${url}`;
  // Facebook does not keep the part after #, so its link carries the plan as ?p=
  const fb = `${location.origin}${location.pathname}?p=${e(location.hash.slice(1))}`;
  sharing.innerHTML = ("share" in navigator ? '<button type="button" id="send">Send with an app</button>' : "") + '<button type="button" id="copy">Copy the link</button>'
    + (phone ? `<a href="sms:?&body=${e(both)}">Text message</a>` : "") + `<a href="mailto:?subject=${e("So, what's the plan?")}&body=${e(both)}">E-mail</a>`
    + `<a href="https://wa.me/?text=${e(both)}" target="_blank" rel="noopener">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u=${e(fb)}" target="_blank" rel="noopener">Facebook</a>`;
}
$("share").addEventListener("click", (e) => {
  sharing.hidden = !sharing.hidden; (e.currentTarget as HTMLElement).setAttribute("aria-expanded", String(!sharing.hidden));
  if (!sharing.hidden) { drawWays(); sharing.querySelector<HTMLElement>("button,a")?.focus(); }
});
sharing.addEventListener("click", async (e) => {
  const b = (e.target as HTMLElement).closest("button"); if (!b) return;
  if (b.id === "send") navigator.share({ title: "So, what's the plan?", text: shareText(), url: location.href }).catch(() => {});
  if (b.id === "copy") {
    try { await navigator.clipboard.writeText(location.href); b.textContent = "Link copied ✓"; } catch { say("The link to this plan is in the address bar. Copy it from there."); return; }
    setTimeout(() => (b.textContent = "Copy the link"), 1800);
  }
});
let waiting = 0;
hour.addEventListener("input", () => { cancelAnimationFrame(waiting); waiting = requestAnimationFrame(light); });
list.addEventListener("click", (e) => {
  const el = e.target as HTMLElement, li = el.closest("li"); if (!li || el.closest("a")) return;
  const i = +li.dataset.i!;
  if (!el.closest("button")) return go(i);
  if (mine) pick(stops[i].place as Spot); else swap(i);
  (list.children[Math.min(i, list.children.length - 1)]?.querySelector("button") ?? $("v-places")).focus({ preventScroll: true });
});
let width = 0;
new ResizeObserver(() => { const w = over.clientWidth; if (w !== width) { width = w; frame(view === "places"); drawMap(); } }).observe(over);

// the map: drag, pinch, wheel with ctrl, buttons, and a tap on a place
const fingers = new Map<number, { x: number; y: number }>(); let moved = 0, drawing = 0;
/** While a finger moves, the ready picture moves along; it is drawn again when the finger rests. */
const soon = () => {
  const s = drawn.k / look.k, moveTo = `translate(${(drawn.x - look.x) / look.k}px,${(drawn.y - look.y) / look.k}px) scale(${s})`;
  over.style.transform = canvas.style.transform = moveTo; clearTimeout(drawing); drawing = window.setTimeout(() => move({}), 140);
};
let edge = { left: 0, top: 0 }; const spotOf = (e: MouseEvent) => ({ x: e.clientX - edge.left, y: e.clientY - edge.top });
over.addEventListener("pointerdown", (e) => { if (!fingers.size) { moved = 0; move({}); edge = over.getBoundingClientRect(); } fingers.set(e.pointerId, spotOf(e)); if (view === "places" || e.pointerType === "mouse") over.setPointerCapture(e.pointerId); });
over.addEventListener("pointermove", (e) => {
  const was = fingers.get(e.pointerId); if (!was) return;
  const now = spotOf(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], dx = now.x - was.x, dy = now.y - was.y;
  moved += Math.hypot(dx, dy); fingers.set(e.pointerId, now); if (moved < 6 || (view === "plan" && e.pointerType !== "mouse")) return; // over the plan a finger scrolls the page
  if (other) {
    const k = Math.max(0.25, Math.min(6, (look.k * Math.hypot(was.x - other.x, was.y - other.y)) / Math.max(1, Math.hypot(now.x - other.x, now.y - other.y)))), px = (now.x + other.x) / 2 - over.clientWidth / 2, py = (now.y + other.y) / 2 - over.clientHeight / 2;
    look = { k, x: look.x + px * (look.k - k) - (dx / 2) * k, y: look.y + py * (look.k - k) - (dy / 2) * k };
  } else look = { ...look, x: look.x - dx * look.k, y: look.y - dy * look.k };
  soon();
});
const lift = (e: PointerEvent) => {
  const had = fingers.delete(e.pointerId); if (had && moved >= 6 && !fingers.size) move({});
  if (!had || e.type === "pointercancel" || moved >= 6 || fingers.size) return;
  const here = spotOf(e), at = [look.x + (here.x - over.clientWidth / 2) * look.k, look.y + (here.y - over.clientHeight / 2) * look.k], off = (p: Spot) => Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) / look.k;
  const stop = stops.map((s, i) => ({ i, d: off(s.place as Spot) })).filter((x) => x.d < 24).sort((a, b) => a.d - b.d)[0];
  if (view === "plan") { if (stop) go(stop.i); return; }
  const best = found.map((p) => ({ p, d: off(p) })).filter((x) => x.d < 22).sort((a, b) => a.d - b.d)[0];
  choose(stop && (!best || stop.d < 14) ? (stops[stop.i].place as Spot) : best?.p ?? null);
};
over.addEventListener("pointerup", lift); over.addEventListener("pointercancel", lift);
over.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); edge = over.getBoundingClientRect(); const { x, y } = spotOf(e); zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2, x, y); }, { passive: false });
$("in").addEventListener("click", () => zoom(1 / 1.5)); $("out").addEventListener("click", () => zoom(1.5));
$("all").addEventListener("click", () => { frame(view === "places"); drawMap(); });

// ---- all places: lists, search, and picking

let lists = new Set<string>(), found: Spot[] = [], rows = 24, unknown = 0;
const noHours = (p: Spot) => !p.always && !(p.hours || p.checked?.hours || p.guide?.hours);
const worth = (p: Spot) => (p.text ? 4 : 0) + (p.checked?.hours ? 3 : 0) + (p.guide ? 3 : 0) + (p.said ? 1 : 0) + (p.website ? 0.5 : 0) + (p.hours ? 0.5 : 0) + (p.tags.artist_name ? 0.5 : 0);
const sorted = [...data.places].sort((a, b) => worth(b) - worth(a) || Number(/^\d/.test(a.name)) - Number(/^\d/.test(b.name)) || a.name.localeCompare(b.name, "da")), visitable = maybeOpen(isOpen);
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("ø", "o").replaceAll("æ", "ae");
const texts = new Map(sorted.map((p) => [p, plain([p.name, what(p), words(p), p.guide?.text, p.tags.cuisine, p.tags.sport, LISTS.find((l) => l.id === p.list)!.name].join(" "))]));
/** Some time during the outing there is room for a visit; places without known hours do not count. */
const openThen = (p: Spot) => {
  if (noHours(p)) return false;
  for (let t = +request.from; t + p.stay[0] * MIN <= +request.to; t += 30 * MIN) if (visitable(p, new Date(t), new Date(t + p.stay[0] * MIN))) return true;
  return false;
};
function sieve() {
  const asked = plain($<HTMLInputElement>("word").value).split(/\s+/).filter(Boolean), now = $<HTMLInputElement>("open").checked;
  found = sorted.filter((p) => (!lists.size || lists.has(p.list)) && asked.every((w) => texts.get(p)!.includes(w)));
  unknown = found.filter(noHours).length; if (now) found = found.filter(openThen);
  // a place with the word in its name comes before one that only mentions it
  if (asked.length) found = found.map((p) => ({ p, n: asked.every((w) => plain(p.name).includes(w)) ? 0 : 1 })).sort((a, b) => a.n - b.n).map((x) => x.p);
}
const button = (p: Spot) => `<button type="button" class="pick" aria-pressed="${picks.includes(p)}" aria-label="${picks.includes(p) ? "Remove" : "Add"} ${safe(p.name)}">${picks.includes(p) ? "Added ✓" : "+ Add"}</button>`;
function drawPlaces() {
  sieve();
  $("lists").innerHTML = `<button type="button" data-l="" aria-pressed="${!lists.size}">Everything</button>` + LISTS.map((l) => `<button type="button" data-l="${l.id}" aria-pressed="${lists.has(l.id)}"><i style="background:${l.colour}"></i>${safe(l.name)}</button>`).join("");
  const hidden = $<HTMLInputElement>("open").checked ? unknown : 0, also = hidden ? ` The hours of ${hidden} more are not known.` : "";
  $("count").textContent = (found.length ? `${found.length} ${found.length === 1 ? "place" : "places"}, all on the map. Tap one to see where it is.` : "No place fits. Try another word or another list.") + also;
  $("rows").innerHTML = found.slice(0, rows).map((p) => `<li data-id="${safe(p.id)}"><i style="background:${colourOf(p)}"></i><div><h3><button type="button" class="name">${safe(p.name)}</button></h3><p class="what">${safe(what(p))}${tip(p)}</p>${words(p) ? `<p>${safe(words(p))}</p>` : ""}
    <p class="hours">${hoursText(p, onDay(p, request.from))}</p><p class="links">${links(p)}</p></div>${button(p)}</li>`).join("");
  $("more").hidden = found.length <= rows;
  drawCard(); drawTray(); drawMap();
}
function drawCard() {
  const p = view === "places" ? chosen : null, card = $("card"); card.hidden = !p; document.body.classList.toggle("carded", Boolean(p)); if (!p) return;
  card.innerHTML = `<button type="button" class="shut" aria-label="Close">×</button><h3>${safe(p.name)}</h3><p class="what">${safe(what(p))}. ${hoursText(p, onDay(p, request.from))}.${tip(p)}</p>${words(p) ? `<p>${safe(words(p))}</p>` : ""}<div><span class="links">${links(p)}</span>${button(p)}</div>`;
}
function choose(p: Spot | null, goThere = false) {
  chosen = p; drawCard();
  if (p && goThere) { move({ x: p.at[0], y: p.at[1] + (wide() ? 0 : 130 * Math.min(look.k, 1.2)), k: Math.min(look.k, 1.2) }); document.querySelector(".stage")!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: wide() ? "start" : "nearest" }); } else drawMap();
}
/** Adds a place to the picks or takes it out; a plan made of picks follows at once. */
function pick(p: Spot) {
  if (picks.includes(p)) picks = picks.filter((x) => x !== p);
  else if (picks.length >= MOST) return trayNote(`${MOST} places are the most for one day. Remove one first.`);
  else picks = [...picks, p];
  if (mine) { if (picks.length) { const keep = { ...look }; planPicks(request); if (view === "places") { look = keep; drawMap(); } } else { plan(request); } }
  if (view === "places") {
    document.querySelectorAll<HTMLElement>("#rows li").forEach((li) => { if (li.dataset.id === p.id) li.querySelector(".pick")!.outerHTML = button(p); });
    drawCard(); drawMap();
  }
  drawTray();
}
let trayText = "";
const trayNote = (text: string) => { trayText = text; drawTray(); trayText = ""; };
function drawTray() {
  const tray = $("tray"); tray.hidden = view === "plan"; document.body.classList.toggle("trayed", !tray.hidden); if (tray.hidden) return;
  if (!picks.length) { tray.innerHTML = `<p role="status"><b>No picks yet.</b> ${trayText ? safe(trayText) : "Add places, or let us choose."}</p><button type="button" id="auto">Plan it for me</button>`; return; }
  tray.innerHTML = `<p role="status"><b>${picks.length} ${picks.length === 1 ? "pick" : "picks"}</b> ${trayText ? safe(trayText) : `<span>${safe(picks.map((p) => p.name).join(", "))}</span>`}</p><button type="button" id="clear">Clear</button><button type="button" id="make">${mine ? "See my plan" : "Make my plan"}</button>`;
}
function setView(next: typeof view) {
  view = next; document.body.dataset.view = view; chosen = null; sharing.hidden = true; $("share").setAttribute("aria-expanded", "false");
  $("v-plan").setAttribute("aria-pressed", String(view === "plan")); $("v-places").setAttribute("aria-pressed", String(view === "places"));
  list.hidden = view === "places"; document.querySelector<HTMLElement>(".bar")!.hidden = view === "places"; $("places").hidden = view === "plan";
  frame(view === "places"); if (view === "places") drawPlaces(); else { drawCard(); drawTray(); drawMap(); }
}
$("v-plan").addEventListener("click", () => setView("plan")); $("v-places").addEventListener("click", () => setView("places"));
$("lists").addEventListener("click", (e) => {
  const id = (e.target as HTMLElement).closest("button")?.dataset.l; if (id === undefined) return;
  if (!id) lists = new Set(); else if (lists.has(id)) lists.delete(id); else lists.add(id);
  rows = 24; chosen = null; drawPlaces(); document.querySelector<HTMLElement>(`#lists [data-l="${id}"]`)?.focus({ preventScroll: true });
});
let typing = 0;
$("word").addEventListener("input", () => { clearTimeout(typing); typing = window.setTimeout(() => { rows = 24; drawPlaces(); }, 150); });
$("open").addEventListener("change", () => { rows = 24; drawPlaces(); });
$("more").addEventListener("click", () => { const first = rows; rows += 48; drawPlaces(); $("rows").children[first]?.querySelector<HTMLElement>(".name")?.focus({ preventScroll: true }); });
$("rows").addEventListener("click", (e) => {
  const el = e.target as HTMLElement, p = byId.get(el.closest("li")?.dataset.id ?? ""); if (!p || el.closest("a")) return;
  if (el.closest(".pick")) { pick(p); [...$("rows").children].find((li) => (li as HTMLElement).dataset.id === p.id)?.querySelector<HTMLElement>(".pick")?.focus({ preventScroll: true }); } else if (el.closest(".name")) choose(p, true);
});
$("card").addEventListener("click", (e) => { const el = e.target as HTMLElement; if (el.closest(".shut")) choose(null); else if (el.closest(".pick") && chosen) pick(chosen); });
$("tray").addEventListener("click", (e) => {
  const id = (e.target as HTMLElement).id;
  if (id === "clear") { picks = []; if (mine) plan(request); drawPlaces(); }
  if (id === "auto") { if (mine) plan(request); setView("plan"); document.querySelector(".stage")!.scrollIntoView({ block: "start" }); $("v-plan").focus({ preventScroll: true }); }
  if (id === "make") { if (!mine) planPicks(request); setView("plan"); document.querySelector(".stage")!.scrollIntoView({ block: "start" }); $("v-plan").focus({ preventScroll: true }); }
});
addEventListener("hashchange", () => open(fromHash(location.hash)));

// ---- the start: the plan from the link, or the next ordinary day

function open(link: Shared | null) {
  const r = link?.request ?? { ...firstOuting(new Date()), occasion: "date" as const, budget: "medium" as const };
  shown = new Set(); request = r; showRequest(r);
  if (link?.mine) {
    picks = [...new Set(link.mine)].map((id) => byId.get(id)).filter((p) => p !== undefined).slice(0, MOST);
    if (picks.length) return planPicks(r);
  }
  if (link?.stops.length) {
    const back = link.stops.map((s) => ({ role: s.role, place: byId.get(s.id)!, to: s.to, from: s.to, walk: 0 }));
    const ready = back.every((s) => s.place) && retime(back, r, isOpen, onFoot);
    mine = null; if (ready) return show(ready);
    if (plan(r)) say("Something in this link is no longer open at that time, so here is a new plan for the same hours.");
    return;
  }
  plan(r);
}
// a link from Facebook has the plan after ?p= instead of #
const fromFacebook = new URLSearchParams(location.search).get("p");
if (fromFacebook) history.replaceState(null, "", `${location.pathname}#${fromFacebook}`);
const first = fromHash(location.hash);
open(first);
// a shared plan opens as the plan; otherwise the website starts with all places
setView(first?.stops.length || first?.mine?.length ? "plan" : "places");

// ---- on the device: the finished website keeps itself, so it opens without the internet
if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
