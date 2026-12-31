// Keeps the whole website on the device, so it opens without the internet.
// The build puts the list of files and a version made from their contents in the two lines below.
const FILES = __FILES__;
const VERSION = "__VERSION__";

// Other projects on the same address have their own stores, so only names with this start are ours.
const OURS = "so-whats-the-plan-", STORE = OURS + VERSION, HOME = new URL("./", self.location).href;
const PATIENCE = 3000; // on a very slow network, show the kept page after this many milliseconds

self.addEventListener("install", (e) => {
  // files in assets/ have a hash in the name and never change; the others must come fresh
  const wanted = FILES.map((f) => new Request(new URL(f, HOME), { cache: f.startsWith("assets/") ? "default" : "reload" }));
  e.waitUntil(caches.open(STORE).then((c) => c.addAll(wanted)));
});

// A new version waits until the old one is closed everywhere, so a page never mixes files of two versions.
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((names) => Promise.all(names.filter((n) => n.startsWith(OURS) && n !== STORE).map((n) => caches.delete(n)))));
});

const kept = (url) => caches.open(STORE).then((c) => c.match(url));

/** The page itself: the newest one from the network, or the kept one when the network is away or too slow. */
async function page(request) {
  const fresh = fetch(request), late = new Promise((done) => setTimeout(done, PATIENCE));
  const answer = await Promise.race([fresh.catch(() => undefined), late]);
  return answer?.ok ? answer : (await kept(HOME)) ?? fresh;
}

self.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET" || !url.href.startsWith(HOME)) return;
  const plain = url.origin + url.pathname; // a shared plan can come as ?p=
  if (request.mode === "navigate" && (plain === HOME || plain === HOME + "index.html")) e.respondWith(page(request));
  else e.respondWith(kept(plain).then((found) => found ?? fetch(request)));
});
