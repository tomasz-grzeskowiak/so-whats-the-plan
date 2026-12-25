// Shortest ways on foot along the streets. All positions are metres on the map.
export type Point = [number, number];
/** n: x, y of every junction. e: junction, junction, metres, then the x, y of the bends between them. */
export type Streets = { n: number[]; e: number[][] };
export type Way = { metres: number; line: Point[] };
export const PACE = 80; // metres a minute
const FAR = 1500; // metres; the planner never sends anybody on a longer walk, so the search stops there

export function walker(s: Streets, far = FAR) {
  const size = s.n.length / 2, next: number[][] = Array.from({ length: size }, () => []);
  s.e.forEach((e, i) => { next[e[0]].push(i); if (e[0] !== e[1]) next[e[1]].push(i); });
  const nearest = ([x, y]: Point) => {
    let best = 0, far = Infinity;
    for (let i = 0; i < size; i++) { const d = (s.n[2 * i] - x) ** 2 + (s.n[2 * i + 1] - y) ** 2; if (d < far) { far = d; best = i; } }
    return { at: best, off: Math.sqrt(far) };
  };
  const ends = new Map<string, { at: number; off: number }>(), trees = new Map<number, { far: Map<number, number>; back: Map<number, number> }>();
  const end = (p: Point) => { const k = p.join(); let v = ends.get(k); if (!v) ends.set(k, (v = nearest(p))); return v; };
  /** Everything within a walk from one junction (Dijkstra with a heap). */
  const tree = (start: number, limit = far) => {
    let t = trees.get(start);
    if (t) return t;
    const far = new Map([[start, 0]]), back = new Map<number, number>(), done = new Set<number>(), heap: [number, number][] = [[0, start]];
    while (heap.length) {
      const [d, at] = heap[0], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; }
      }
      if (done.has(at)) continue;
      done.add(at);
      for (const i of next[at]) {
        const e = s.e[i], to = e[0] === at ? e[1] : e[0], sum = d + e[2];
        if (sum > limit || sum >= (far.get(to) ?? Infinity)) continue;
        far.set(to, sum); back.set(to, i); heap.push([sum, to]);
        for (let c = heap.length - 1; c;) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; }
      }
    }
    trees.set(start, (t = { far, back }));
    return t;
  };
  const metres = (a: Point, b: Point) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) > far) return Infinity; const p = end(a), q = end(b); return (tree(p.at).far.get(q.at) ?? Infinity) + p.off + q.off; };
  return {
    minutes: (a: Point, b: Point) => Math.max(1, Math.ceil(metres(a, b) / PACE)),
    way(a: Point, b: Point): Way | null {
      const p = end(a), q = end(b), t = tree(p.at);
      if (!t.far.has(q.at)) return null;
      const line: Point[] = [[s.n[2 * q.at], s.n[2 * q.at + 1]]];
      for (let at = q.at; at !== p.at;) {
        const e = s.e[t.back.get(at)!], bends: Point[] = [];
        for (let i = 3; i < e.length; i += 2) bends.push([e[i], e[i + 1]]);
        if (e[1] === at) bends.reverse(); // stored from e[0] to e[1]; we walk back from `at`
        const from = e[0] === at ? e[1] : e[0];
        line.push(...bends, [s.n[2 * from], s.n[2 * from + 1]]); at = from;
      }
      return { metres: Math.round(metres(a, b)), line: [a, ...line.reverse(), b] };
    },
  };
}
