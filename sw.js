// Offline support: serve every request from the cache first, and only use the network for files not cached yet.
// Bump VERSION on every deploy that changes a file. The browser notices sw.js changed, downloads the
// whole SHELL again into a fresh cache, and deletes the old one; without a bump, visitors keep the old files.
const VERSION = "v2";
const SHELL_CACHE = `glyph-shell-${VERSION}`;
const FONT_CACHE = "glyph-fonts";
const SHELL = [
  "./",
  "./index.html",
  "./app.js",
  "./styles.css",
  "./vendor/jsQR.js",
  "./vendor/qrcode.min.js",
  "./manifest.webmanifest",
  "./icon.png",
];
const FONT_ORIGINS = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  // cache: "reload" skips the browser's HTTP cache so a new VERSION always gets the freshly deployed files.
  const requests = SHELL.map((url) => new Request(url, { cache: "reload" }));
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("glyph-shell-") && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  // Every page is index.html with a different query string.
  const key = request.mode === "navigate" ? "./" : request;
  const cached = await cache.match(key, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") await cache.put(key, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (FONT_ORIGINS.includes(url.origin)) {
    event.respondWith(cacheFirst(request, FONT_CACHE));
  } else if (url.origin === self.location.origin && url.pathname.startsWith(new URL("./", self.location.href).pathname)) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  }
});
