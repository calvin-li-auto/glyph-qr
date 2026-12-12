// Offline support: precache the app shell, prefer fresh files when online, fall back to the cache offline.
// Bump VERSION when the SHELL list changes; ordinary file edits are picked up by the network-first fetch.
const VERSION = "v1";
const SHELL_CACHE = `glyph-shell-${VERSION}`;
const FONT_CACHE = "glyph-fonts";
const SHELL = [
  "./",
  "./index.html",
  "./app.js",
  "./qr-text.js",
  "./styles.css",
  "./vendor/jsQR.js",
  "./vendor/qrcode.min.js",
  "./manifest.webmanifest",
  "./favicon.png",
  "./apple-touch-icon.png",
  "./icon-512.png",
];
const FONT_ORIGINS = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("glyph-shell-") && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((v) => (clearTimeout(t), resolve(v)), (e) => (clearTimeout(t), reject(e)));
  });
}

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const isPage = request.mode === "navigate";
  try {
    const response = await withTimeout(fetch(request), 3000);
    if (response.ok) await cache.put(isPage ? "./" : request, response.clone());
    return response;
  } catch (err) {
    // Every page is index.html with a different query string.
    const cached = isPage
      ? (await cache.match("./")) ?? (await cache.match("./index.html"))
      : await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw err;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(FONT_CACHE);
  const cached = await cache.match(request);
  const fresh = fetch(request)
    .then((r) => {
      if (r.ok || r.type === "opaque") cache.put(request, r.clone());
      return r;
    })
    .catch(() => cached);
  return cached ?? fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (FONT_ORIGINS.includes(url.origin)) {
    event.respondWith(staleWhileRevalidate(request));
  } else if (url.origin === self.location.origin && url.pathname.startsWith(new URL("./", self.location.href).pathname)) {
    event.respondWith(networkFirst(request));
  }
});
